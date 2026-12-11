// Inicializa a conexão com o Supabase
const SUPABASE_URL = 'https://rtuidwijcbwffyajryog.supabase.co';
const SUPABASE_KEY = 'sb_publishable_RD1JvEIn_0kC2O3OToXk7w_5x0Pwtue';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let todosAgendamentos = [];
let filtroDataAtual = ''; // '' = todos | 'YYYY-MM-DD' = data filtrada

document.addEventListener('DOMContentLoaded', async () => {
  const telaLogin = document.getElementById('tela-login');
  const painelAdmin = document.getElementById('painel-admin');
  const formLogin = document.getElementById('form-login');
  const erroLogin = document.getElementById('erro-login');
  const btnSair = document.getElementById('btn-sair');
  const botoesFiltro = document.querySelectorAll('.btn-filtro');
  const inputFiltroData = document.getElementById('filtro-data-input');

  // Verifica se o barbeiro já possui uma sessão ativa
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    exibirPainel(session.user);
  }

  // Login com E-mail e Senha
  formLogin.addEventListener('submit', async (e) => {
    e.preventDefault();
    erroLogin.classList.add('oculto');

    const email = document.getElementById('email-admin').value.trim();
    const password = document.getElementById('senha-admin').value;
    const btnEntrar = document.getElementById('btn-entrar');

    btnEntrar.disabled = true;
    btnEntrar.innerText = 'Verificando...';

    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    btnEntrar.disabled = false;
    btnEntrar.innerText = '🔐 Acessar Painel';

    if (error) {
      erroLogin.innerText = 'E-mail ou senha inválidos.';
      erroLogin.classList.remove('oculto');
      return;
    }

    exibirPainel(data.user);
  });

  // Logout
  btnSair.addEventListener('click', async () => {
    await supabaseClient.auth.signOut();
    painelAdmin.classList.add('oculto');
    telaLogin.classList.remove('oculto');
  });

  // Botões de filtro rápido (Todos / Hoje / Amanhã)
  botoesFiltro.forEach((botao) => {
    botao.addEventListener('click', () => {
      botoesFiltro.forEach((b) => b.classList.remove('ativo'));
      botao.classList.add('ativo');
      inputFiltroData.value = '';

      const tipo = botao.dataset.filtro;
      if (tipo === 'todos') {
        filtroDataAtual = '';
      } else if (tipo === 'hoje') {
        filtroDataAtual = obterDataISO(0);
      } else if (tipo === 'amanha') {
        filtroDataAtual = obterDataISO(1);
      }

      renderizarAgendamentos();
    });
  });

  // Seletor de data específica
  inputFiltroData.addEventListener('change', (e) => {
    botoesFiltro.forEach((b) => b.classList.remove('ativo'));
    filtroDataAtual = e.target.value;
    renderizarAgendamentos();
  });

  function exibirPainel(user) {
    telaLogin.classList.add('oculto');
    painelAdmin.classList.remove('oculto');
    document.getElementById('usuario-logado').innerText = `Logado como: ${user.email}`;
    carregarAgendamentos();
  }
});

// Retorna data no formato YYYY-MM-DD ajustada ao fuso local
function obterDataISO(diasAdicionais = 0) {
  const data = new Date();
  data.setDate(data.getDate() + diasAdicionais);
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

async function carregarAgendamentos() {
  const { data, error } = await supabaseClient
    .from('agendamentos')
    .select('*')
    .order('data_agendamento', { ascending: true })
    .order('horario', { ascending: true });

  if (error) {
    console.error('Erro ao buscar agendamentos:', error);
    alert('Erro ao carregar agendamentos do banco.');
    return;
  }

  todosAgendamentos = data || [];
  renderizarAgendamentos();
}

function renderizarAgendamentos() {
  const listaPendentes = document.getElementById('lista-pendentes');
  const listaConfirmados = document.getElementById('lista-confirmados');
  const contPendentes = document.getElementById('cont-pendentes');
  const contConfirmados = document.getElementById('cont-confirmados');

  // Aplica o filtro de data caso algum esteja ativo
  const filtrados = filtroDataAtual
    ? todosAgendamentos.filter((item) => item.data_agendamento === filtroDataAtual)
    : todosAgendamentos;

  const pendentes = filtrados.filter((item) => item.status !== 'Confirmado');
  const confirmados = filtrados.filter((item) => item.status === 'Confirmado');

  contPendentes.innerText = pendentes.length;
  contConfirmados.innerText = confirmados.length;

  listaPendentes.innerHTML = pendentes.length === 0
    ? '<p class="mensagem-vazia">Nenhum agendamento pendente para este filtro.</p>'
    : pendentes.map((item) => criarCardHTML(item, false)).join('');

  listaConfirmados.innerHTML = confirmados.length === 0
    ? '<p class="mensagem-vazia">Nenhum agendamento confirmado para este filtro.</p>'
    : confirmados.map((item) => criarCardHTML(item, true)).join('');
}

function criarCardHTML(item, isConfirmado) {
  const dataFormatada = item.data_agendamento.split('-').reverse().join('/');
  const badgeClass = isConfirmado ? 'badge-status confirmado' : 'badge-status';

  const botaoPrincipal = isConfirmado
    ? `<button type="button" class="btn-acao btn-whatsapp" onclick="abrirWhatsApp(${item.id})">📲 Reenviar WhatsApp</button>`
    : `<button type="button" class="btn-acao btn-confirmar" onclick="confirmarAgendamento(${item.id})">✅ Confirmar e Avisar</button>`;

  return `
    <article class="agendamento-card">
      <div class="agendamento-topo">
        <span class="cliente-nome">${item.nome}</span>
        <span class="${badgeClass}">${item.status}</span>
      </div>
      <div class="agendamento-detalhes">
        <div>✂️ <strong>Serviço:</strong> ${item.servico}</div>
        <div>📅 <strong>Data:</strong> ${dataFormatada} às 🕒 <strong>${item.horario}</strong></div>
        <div>📱 <strong>Telefone:</strong> ${item.telefone} • <strong>CPF:</strong> ${item.cpf}</div>
      </div>
      <div class="acoes-card">
        ${botaoPrincipal}
        <button type="button" class="btn-acao btn-excluir" onclick="excluirAgendamento(${item.id})">🗑️ Excluir</button>
      </div>
    </article>
  `;
}

// Monta a mensagem e abre o WhatsApp automaticamente
function abrirWhatsApp(id) {
  const agendamento = todosAgendamentos.find((item) => item.id === id);
  if (!agendamento) return;

  const numeroLimpo = agendamento.telefone.replace(/\D/g, '');
  const numeroComDDI = numeroLimpo.startsWith('55') ? numeroLimpo : `55${numeroLimpo}`;
  const dataFormatada = agendamento.data_agendamento.split('-').reverse().join('/');
  const primeiroNome = agendamento.nome.split(' ')[0];

  const mensagem = `Olá, *${primeiroNome}*! 💈\n\nSeu agendamento na *Barbearia da Tropa* está *CONFIRMADO*!\n\n✂️ *Serviço:* ${agendamento.servico}\n📅 *Data:* ${dataFormatada}\n🕒 *Horário:* ${agendamento.horario}\n\nTe aguardamos!`;

  const urlWhatsApp = `https://wa.me/${numeroComDDI}?text=${encodeURIComponent(mensagem)}`;
  window.open(urlWhatsApp, '_blank');
}

async function confirmarAgendamento(id) {
  const { error } = await supabaseClient
    .from('agendamentos')
    .update({ status: 'Confirmado' })
    .eq('id', id);

  if (error) {
    console.error('Erro ao confirmar:', error);
    alert('Não foi possível confirmar o agendamento. Verifique se você está logado.');
    return;
  }

  // Abre o WhatsApp do cliente imediatamente após confirmar no banco
  abrirWhatsApp(id);
  await carregarAgendamentos();
}

async function excluirAgendamento(id) {
  const confirmar = confirm('Tem certeza que deseja excluir este agendamento?');
  if (!confirmar) return;

  const { error } = await supabaseClient
    .from('agendamentos')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Erro ao excluir:', error);
    alert('Não foi possível excluir o registro.');
    return;
  }

  await carregarAgendamentos();
}