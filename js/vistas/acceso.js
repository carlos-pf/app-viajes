import { $, aviso } from '../ui.js';

export function montar(root, _params, ctx) {
  const btn = $('#btnEntrar', root);

  if (!ctx.auth) {
    $('#txtEntrar', root).textContent = 'Entrar (modo prueba)';
    btn.onclick = () => {
      sessionStorage.setItem('viajes-prueba', '1');
      ctx.usuario = { displayName: '', local: true };
      ctx.ir('#/portada');
    };
    return;
  }

  btn.onclick = async () => {
    const { auth, signInWithPopup, GoogleAuthProvider } = ctx.auth;
    try {
      btn.disabled = true;
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      if (e.code !== 'auth/popup-closed-by-user') aviso('No se ha podido iniciar sesión.');
    } finally {
      btn.disabled = false;
    }
  };
}