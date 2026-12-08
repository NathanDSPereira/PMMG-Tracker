import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { formatPercent } from '../../utils/formatters.js';
import { IconAcerto, IconErro, IconFechar } from './icons.js';

export function Card({ titulo, acoes, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(titulo || acoes) && (
        <div className="card-head">
          {titulo && <h2>{titulo}</h2>}
          {acoes}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ rotulo, valor, detalhe, icone: Icone, tom }) {
  return (
    <div className="card stat">
      <span className="stat-label">
        {Icone && <Icone aria-hidden="true" className={tom} />}
        {rotulo}
      </span>
      <strong className="stat-value">{valor}</strong>
      {detalhe && <span className="muted small">{detalhe}</span>}
    </div>
  );
}

export function Vazio({ titulo, children }) {
  return (
    <div className="empty">
      <strong>{titulo}</strong>
      {children}
    </div>
  );
}

// Não usa o envio nativo do navegador: ambientes embutidos (sandbox) o bloqueiam sem avisar.
// O botão de salvar deve ser type="button" e chamar a mesma função de onEnviar.
export function Formulario({ onEnviar, children }) {
  const teclar = (e) => {
    if (e.key !== 'Enter' || e.defaultPrevented || e.target.tagName !== 'INPUT' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    onEnviar();
  };
  return <form noValidate onKeyDown={teclar} onSubmit={(e) => e.preventDefault()}>{children}</form>;
}

export function Campo({ rotulo, erro, dica, id, children }) {
  return (
    <div className={`field ${erro ? 'invalid' : ''}`}>
      <label htmlFor={id}>{rotulo}</label>
      {children}
      {erro ? <span className="field-error" id={`${id}-erro`} role="alert">{erro}</span> : dica && <span className="muted small">{dica}</span>}
    </div>
  );
}

// Aproveitamento com cor e número (a cor nunca é a única informação).
export function Percentual({ valor }) {
  const tom = valor === null ? '' : valor >= 70 ? 'ok' : valor >= 50 ? 'warn' : 'bad';
  return <span className={`pill ${tom}`}>{formatPercent(valor)}</span>;
}

export function Modal({ titulo, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} className="modal" aria-label={titulo} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="card-head">
        <h2>{titulo}</h2>
        <button type="button" className="btn icon" onClick={onClose} aria-label="Fechar"><IconFechar /></button>
      </div>
      {children}
    </dialog>
  );
}

export function Confirmacao({ titulo, mensagem, rotulo = 'Excluir', onConfirm, onClose }) {
  return (
    <Modal titulo={titulo} onClose={onClose}>
      <p>{mensagem}</p>
      <div className="actions end">
        <button type="button" className="btn" onClick={onClose} autoFocus>Cancelar</button>
        <button type="button" className="btn danger" onClick={() => { onConfirm(); onClose(); }}>{rotulo}</button>
      </div>
    </Modal>
  );
}

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const avisar = useCallback((mensagem, tipo = 'ok') => {
    clearTimeout(timer.current);
    setToast({ mensagem, tipo });
    timer.current = setTimeout(() => setToast(null), tipo === 'ok' ? 3500 : 7000);
  }, []);
  return (
    <ToastContext.Provider value={avisar}>
      {children}
      <div className="toast-area" aria-live="polite">
        {toast && (
          <div className={`toast ${toast.tipo}`}>
            {toast.tipo === 'ok' ? <IconAcerto aria-hidden="true" /> : <IconErro aria-hidden="true" />}
            {toast.mensagem}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
