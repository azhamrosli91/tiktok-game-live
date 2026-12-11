import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ChatSimulator from './ChatSimulator';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{location.pathname==='/chat-simulator'?<ChatSimulator/>:<App/>}</React.StrictMode>);

