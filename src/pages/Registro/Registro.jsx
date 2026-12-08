import RegistroForm from '../../components/forms/RegistroForm.jsx';
import { Card, Vazio, useToast } from '../../components/common/ui.jsx';
import { criarRegistro } from '../../services/registroService.js';

export default function Registro({ app, navegar }) {
  const avisar = useToast();
  if (!app.materias.some((m) => m.ativa)) {
    return (
      <Vazio titulo="Cadastre uma matéria antes de registrar">
        <button type="button" className="btn primary" onClick={() => navegar('materias')}>Ir para Matérias</button>
      </Vazio>
    );
  }
  return (
    <Card titulo="Sessão de estudo" className="narrow">
      <RegistroForm app={app} onSalvar={(dados) => {
        criarRegistro(dados);
        app.recarregar();
        avisar('Registro salvo com sucesso.');
      }} />
    </Card>
  );
}
