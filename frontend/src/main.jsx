import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import * as buffer from "buffer";
window.Buffer = buffer.Buffer;
import process from "process";
window.process = process;
window.global = window;
import { Buffer } from "buffer";
window.Buffer = Buffer;
import Stream from "stream-browserify";
window.stream = Stream;
import { AuthProvider } from './auth/AuthContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <App />
  </AuthProvider>,
)
