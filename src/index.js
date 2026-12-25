import React from 'react';
import ReactDOM from 'react-dom/client';
import App, { forgetOpenFiche } from './App';

// Un plantage d'affichage ne doit jamais laisser un écran blanc : la fiche est déjà sur le téléphone.
class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error(error); forgetOpenFiche(); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ padding: 30, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
        <h2>Un problème est survenu</h2>
        <p>Ta saisie reste sauvegardée sur ce téléphone. Relance l'appli puis ouvre « Fiches enregistrées » pour la reprendre.</p>
        <button style={{ padding: '15px 25px', fontSize: 16 }} onClick={() => window.location.reload()}>Relancer l'appli</button>
      </div>
    );
  }
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<React.StrictMode><ErrorBoundary><App /></ErrorBoundary></React.StrictMode>);

if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));
}
