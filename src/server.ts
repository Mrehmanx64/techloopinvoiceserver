import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import cors from 'cors';
import express, { ErrorRequestHandler, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import mongoose, { isValidObjectId } from 'mongoose';
import { z, ZodError } from 'zod';
import { createToken, safeEqual, verifyToken } from './auth';
import { Counter, Invoice, Settings } from './models';
import { PdfInvoice, renderPdf } from './pdf';
import { calculate } from './totals';

const { MONGODB_URI, ADMIN_API_KEY, CLIENT_ORIGIN = 'http://localhost:5173', PORT = '4000', DEMO_EMAIL, DEMO_PASSWORD } = process.env;
if (!MONGODB_URI || !ADMIN_API_KEY) throw new Error('Set MONGODB_URI and ADMIN_API_KEY');

const str = (max = 200) => z.string().trim().max(max).default('');
const num = (max: number) => z.number().finite().min(0).max(max);
const email = z.union([z.literal(''), z.string().email()]).default('');
const status = z.enum(['draft', 'sent', 'paid', 'overdue', 'cancelled']);
const invoiceBody = z.object({
  client: z.object({ name: z.string().trim().min(1), companyName: str(), email, phone: str(), address: str(500) }),
  currency: z.enum(['BDT', 'USD']).default('BDT'),
  items: z.array(z.object({ description: z.string().trim().min(1).max(1000), quantity: num(100000).positive(), rate: num(1e9) })).min(1).max(100),
  discount: z.object({ type: z.enum(['none', 'fixed', 'percentage']), value: num(1e11) }).default({ type: 'none', value: 0 }),
  tax: z.object({ enabled: z.boolean(), label: str(), rate: num(100) }).default({ enabled: false, label: 'VAT', rate: 0 }),
  additionalCharge: z.object({ enabled: z.boolean(), label: str(), amount: num(1e9) }).default({ enabled: false, label: '', amount: 0 }),
  issueDate: z.string().date(),
  dueDate: z.string().date(),
  notes: str(3000), paymentInstructions: str(3000), terms: str(3000),
}).refine((v) => v.dueDate >= v.issueDate, { message: 'Due date is before issue date', path: ['dueDate'] });

const settingsBody = z.object({
  name: z.string().trim().min(1), email, phone: str(), address: str(500), website: str(),
  logo: z.union([z.literal(''), z.string().max(140000).regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/)]).default(''),
  defaultCurrency: z.enum(['BDT', 'USD']).default('BDT'),
  paymentInstructions: str(3000), notes: str(3000), terms: str(3000),
});

class HttpError extends Error { constructor(public code: number, message: string) { super(message); } }
const token = () => randomBytes(32).toString('base64url');
const today = () => new Date(new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10)); // Dhaka date

async function nextNumber() {
  const year = today().getUTCFullYear();
  const c = await Counter.findByIdAndUpdate(String(year), { $inc: { seq: 1 } }, { upsert: true, new: true });
  return `DTL-${year}-${String(c!.seq).padStart(3, '0')}`;
}
const getSettings = () => Settings.findByIdAndUpdate('business', {}, { upsert: true, new: true, setDefaultsOnInsert: true });
async function snapshot() {
  const s = (await getSettings())!;
  return { name: s.name, email: s.email, phone: s.phone, address: s.address, website: s.website, logo: s.logo };
}
async function find(id: unknown) {
  const doc = isValidObjectId(id) ? await Invoice.findById(id) : null;
  if (!doc) throw new HttpError(404, 'Invoice not found');
  return doc;
}
async function syncOverdue() {
  await Invoice.updateMany({ status: 'sent', dueDate: { $lt: today() } }, { status: 'overdue' });
  await Invoice.updateMany({ status: 'overdue', dueDate: { $gte: today() } }, { status: 'sent' });
}

const secret = `${ADMIN_API_KEY}:${DEMO_PASSWORD}`;
const auth: RequestHandler = (req, _res, next) => {
  const given = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  if (!safeEqual(given, ADMIN_API_KEY) && !verifyToken(given, secret)) throw new HttpError(401, 'Session expired. Sign in again');
  next();
};

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }), express.json({ limit: '200kb' }));

app.post('/api/auth/login', rateLimit({ windowMs: 15 * 60_000, limit: 10, message: { error: 'Too many attempts. Wait 15 minutes' } }), (req, res) => {
  if (!DEMO_EMAIL || !DEMO_PASSWORD) throw new HttpError(503, 'Demo login is off. Set DEMO_EMAIL and DEMO_PASSWORD in server/.env');
  const body = z.object({ email: z.string().max(200), password: z.string().max(200) }).parse(req.body);
  const ok = [safeEqual(body.email.trim().toLowerCase(), DEMO_EMAIL.toLowerCase()), safeEqual(body.password, DEMO_PASSWORD)].every(Boolean);
  if (!ok) throw new HttpError(401, 'Wrong email or password');
  res.json({ token: createToken(secret) });
});
app.use('/api', (_req, _res, next) => next(mongoose.connection.readyState === 1 ? undefined : new HttpError(503, 'Database unavailable. Try again shortly')));

const limiter = rateLimit({ windowMs: 60_000, limit: 30 });
async function findPublic(shareToken: string) {
  await syncOverdue();
  const doc = await Invoice.findOne({ shareToken, shareEnabled: true, status: { $in: ['sent', 'paid', 'overdue'] } })
    .select('-_id invoiceNumber business client currency items subtotal discount tax additionalCharge total issueDate dueDate notes paymentInstructions terms status').lean();
  if (!doc) throw new HttpError(404, 'Invoice not available');
  return doc;
}
function sendPdf(res: express.Response, inv: unknown) {
  const invoice = inv as PdfInvoice;
  res.attachment(`${invoice.invoiceNumber}.pdf`).set('Cache-Control', 'no-store');
  renderPdf(invoice, res);
}
app.get('/api/public/invoices/:token', limiter, async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await findPublic(String(req.params.token)));
});
app.get('/api/public/invoices/:token/pdf', limiter, async (req, res) => {
  sendPdf(res, await findPublic(String(req.params.token)));
});

const api = express.Router();
api.use(auth);

api.get('/settings/business', async (_req, res) => { res.json(await getSettings()); });
api.put('/settings/business', async (req, res) => {
  res.json(await Settings.findByIdAndUpdate('business', settingsBody.parse(req.body), { upsert: true, new: true }));
});

api.post('/invoices', async (req, res) => {
  const body = invoiceBody.parse(req.body);
  const totals = calculate(body);
  res.status(201).json(await Invoice.create({ ...body, ...totals, business: await snapshot(), invoiceNumber: await nextNumber(), shareToken: token() }));
});

api.get('/invoices', async (req, res) => {
  const q = z.object({
    search: z.string().max(100).optional(), status: status.optional(),
    sort: z.enum(['newest', 'oldest', 'highest', 'lowest']).default('newest'),
    page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
  }).parse(req.query);
  await syncOverdue();
  const rx = q.search && new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const filter = {
    ...(q.status && { status: q.status }),
    ...(rx && { $or: [{ invoiceNumber: rx }, { 'client.name': rx }, { 'client.email': rx }] }),
  };
  const sorts: Record<string, Record<string, 1 | -1>> = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, highest: { total: -1 }, lowest: { total: 1 } };
  const [data, count] = await Promise.all([
    Invoice.find(filter).select('-business.logo').sort(sorts[q.sort]).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    Invoice.countDocuments(filter),
  ]);
  res.json({ data, total: count, page: q.page, pages: Math.ceil(count / q.limit) });
});

api.get('/invoices/:id', async (req, res) => { res.json(await find(req.params.id)); });

api.get('/invoices/:id/pdf', async (req, res) => { sendPdf(res, (await find(req.params.id)).toObject()); });

api.put('/invoices/:id', async (req, res) => {
  const body = invoiceBody.parse(req.body);
  const doc = await find(req.params.id);
  doc.set({ ...body, ...calculate(body) });
  await doc.save();
  res.json(doc);
});

api.delete('/invoices/:id', async (req, res) => {
  const doc = await find(req.params.id);
  const { deletedCount } = await Invoice.deleteOne({ _id: doc._id, status: 'draft' });
  if (!deletedCount) throw new HttpError(409, 'Only drafts can be deleted');
  res.status(204).end();
});

api.post('/invoices/:id/duplicate', async (req, res) => {
  const { _id, createdAt, updatedAt, ...src } = (await find(req.params.id)).toObject();
  const term = src.dueDate!.getTime() - src.issueDate!.getTime();
  res.status(201).json(await Invoice.create({
    ...src, business: await snapshot(), invoiceNumber: await nextNumber(), shareToken: token(),
    shareEnabled: true, status: 'draft', issueDate: today(), dueDate: new Date(today().getTime() + term),
  }));
});

api.patch('/invoices/:id/status', async (req, res) => {
  const doc = await find(req.params.id);
  doc.status = z.object({ status }).parse(req.body).status;
  await doc.save();
  res.json(doc);
});

api.patch('/invoices/:id/share', async (req, res) => {
  const { action } = z.object({ action: z.enum(['enable', 'disable', 'regenerate']) }).parse(req.body);
  const doc = await find(req.params.id);
  if (action === 'regenerate') doc.shareToken = token();
  doc.shareEnabled = action !== 'disable';
  await doc.save();
  res.json({ shareEnabled: doc.shareEnabled, shareToken: doc.shareToken });
});

app.use('/api', api);
app.use('/api', (_req, res) => { res.status(404).json({ error: 'Not found' }); });

const onError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) { res.status(400).json({ error: 'Validation failed', issues: err.issues }); return; }
  if (err.code === 11000) { res.status(409).json({ error: 'Duplicate record. Try again' }); return; }
  if (err.name === 'CastError' || err.name === 'ValidationError') { res.status(400).json({ error: 'Invalid data' }); return; }
  const code = err instanceof RangeError ? 400 : err instanceof HttpError ? err.code : err.status ?? 500;
  if (code === 500) console.error(err);
  res.status(code).json({ error: code === 500 ? 'Server error. Try again' : err.message });
};
app.use(onError);

mongoose.connect(MONGODB_URI)
  .then(() => app.listen(Number(PORT), () => console.log(`API on :${PORT}`)))
  .catch((e: Error) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
