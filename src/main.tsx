import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Login from './Login';
import Shell from './Shell';
import View from './View';
import './index.css';

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div className="card m-4"><p>Something went wrong on this page.</p><button className="field" onClick={() => location.assign('/')}>Reload</button></div>
      : this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><ErrorBoundary><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/invoice/share/:token" element={<View />} />
    <Route path="*" element={<Shell />} />
  </Routes></BrowserRouter></ErrorBoundary></StrictMode>,
);
