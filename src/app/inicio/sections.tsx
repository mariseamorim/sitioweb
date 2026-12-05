import Image from 'next/image'
import Link from 'next/link'
import { CheckIcon, SetaDireitaIcon } from '@/components/ModuleIcons'

// Seções da página inicial: para quem é (com as telas do sistema), planos e dúvidas frequentes

const AUDIENCES = [
  {
    shot: 'lite', alt: 'Tela do Anota Aí Leite com o leite do dia',
    eyebrow: 'Produtor', title: 'Só quer anotar o leite?',
    items: ['Um campo para o leite do dia', 'Funciona sem internet e por voz', 'Confere a folha do motorista'],
    cta: 'Começar grátis', href: '/lite/cadastro',
  },
  {
    shot: 'painel', alt: 'Painel da propriedade com tarefas do dia',
    eyebrow: 'Propriedade', title: 'Gestão completa da fazenda',
    items: ['Rebanho, crias, vacinas e reprodução', 'Leite, financeiro, estoque e relatórios', 'Equipe com acesso por perfil'],
    cta: 'Criar conta da propriedade', href: '/cadastro',
  },
  {
    shot: 'motorista', alt: 'Rota de hoje do motorista com as paradas',
    eyebrow: 'Motorista', title: 'A rota do dia no celular',
    items: ['Paradas na ordem, com acesso e telefone', 'Litros de cada sítio e tanque', 'Coleta não feita, com o motivo'],
    cta: 'Sou motorista', href: '/lite/cadastro?perfil=motorista',
  },
  {
    shot: 'laticinio', alt: 'Painel do laticínio com as paradas de hoje',
    eyebrow: 'Laticínio', title: 'Coleta organizada de ponta a ponta',
    items: ['Pontos de coleta, rotas e motoristas', 'Pendências do dia em tempo real', 'Recebido comparado com o coletado'],
    cta: 'Cadastrar laticínio', href: '/organizacao/cadastro?tipo=laticinio',
  },
  {
    shot: 'fornecedor', alt: 'Painel do fornecedor com ofertas e pedidos',
    eyebrow: 'Fornecedor', title: 'Ofertas para quem precisa comprar',
    items: ['Ofertas para os produtores da região', 'Pedidos de orçamento e mensagens', 'Contato direto pelo WhatsApp'],
    cta: 'Sou fornecedor', href: '/fornecedor/cadastro',
  },
]

export function AudienceSection() {
  return (
    <section id="para-quem" className="landing-section landing-container">
      <div className="section-intro">
        <div>
          <p className="landing-eyebrow">Para quem é</p>
          <h2>Não é só um app da fazenda.<br /><em>Liga toda a cadeia do leite.</em></h2>
        </div>
        <p>Produtor, motorista, laticínio e fornecedor usam o mesmo sistema, cada um com a sua tela. O leite anotado no sítio chega ao laticínio, e a oferta do fornecedor chega a quem está com o estoque baixo.</p>
      </div>
      <div className="audience-grid">
        {AUDIENCES.map((a) => (
          <article key={a.shot} className="audience-card">
            <div className="audience-shot">
              <Image src={`/landing/${a.shot}.webp`} alt={a.alt} width={780} height={1688} sizes="210px" />
            </div>
            <div className="audience-body">
              <p className="landing-eyebrow">{a.eyebrow}</p>
              <h3>{a.title}</h3>
              <ul>
                {a.items.map((item) => <li key={item}><span aria-hidden="true"><CheckIcon className="w-3.5 h-3.5" /></span>{item}</li>)}
              </ul>
              <Link href={a.href} className="audience-link">{a.cta} <SetaDireitaIcon className="h-4 w-4" /></Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

// Planos sem preço na página (valores combinados conforme o tamanho). Em cima, os dois planos do produtor, com a
// etiqueta de perfil de cliente (ICP) e a lista de funções ao lado; embaixo, a faixa dos planos para empresas e parceiros.
// O teste de 15 dias é só promessa da página: o sistema não cobra nem bloqueia.
const PLANS = [
  {
    name: 'Anota Aí Leite', tag: 'Para pequeno produtor', price: 'Grátis', note: 'Para quem vende leite ao laticínio', badge: '',
    text: 'Saiba quanto leite entregou e quanto tem a receber, direto pelo celular, sem depender do papel.',
    items: ['Leite do dia no celular', 'Funciona sem internet', 'Anotação por voz', 'Histórico e valor a receber', 'Conferência da folha do motorista'],
    cta: 'Começar grátis', href: '/lite/cadastro', highlight: false,
  },
  {
    name: 'Completo', tag: 'Para sítio e fazenda', price: '15 dias grátis', note: 'Depois, sob consulta conforme o tamanho do rebanho', badge: 'Recomendado',
    text: 'Tudo o que cada animal produz, saúde, reprodução, financeiro e equipe no mesmo lugar.',
    items: ['Usuários sem limite', 'Rebanho, leite, saúde e reprodução', 'Financeiro, estoque e relatórios', 'Ofertas de fornecedores'],
    cta: 'Testar 15 dias grátis', href: '/cadastro', highlight: true,
  },
]

const PARTNERS = [
  {
    name: 'Laticínio', tag: 'Para empresas', note: 'Sob consulta conforme o volume',
    text: 'Rotas, coleta do leite do sítio até a plataforma e controle dos motoristas, sem custo extra por motorista.',
    cta: 'Fale com a gente', href: '#contato',
  },
  {
    name: 'Veterinário', tag: 'Para profissionais', note: 'Sob consulta por propriedade',
    text: 'Painel com todas as propriedades que você atende, agenda de visitas, diagnóstico de prenhez e relatórios.',
    cta: 'Sou veterinário', href: '/veterinario/cadastro',
  },
]

function PlanLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return href.startsWith('#')
    ? <a href={href} className={className}>{children}</a>
    : <Link href={href} className={className}>{children}</Link>
}

export function PlansSection() {
  return (
    <section id="planos" className="plans-section">
      <div className="landing-container">
        <div className="section-intro">
          <div>
            <p className="landing-eyebrow">Planos</p>
            <h2>Comece grátis.<br /><em>Cresça quando precisar.</em></h2>
          </div>
          <p>Teste o plano Completo por 15 dias sem pagar nada. Depois, o valor é combinado conforme o tamanho da sua propriedade. Sem taxa de implantação. O fornecedor divulga as ofertas sem custo durante o lançamento, e o motorista do laticínio já vem incluído.</p>
        </div>
        <div className="plans-grid">
          {PLANS.map((p) => (
            <article key={p.name} className={`plan-card${p.highlight ? ' plan-highlight' : ''}`}>
              {p.badge && <span className="plan-badge"><StarIcon /> {p.badge}</span>}
              <div className="plan-main">
                <span className="plan-tag">{p.tag}</span>
                <h3>{p.name}</h3>
                <p className="plan-price"><strong>{p.price}</strong><span>{p.note}</span></p>
                <p className="plan-text">{p.text}</p>
                <PlanLink href={p.href} className={`landing-button ${p.highlight ? 'button-sage' : 'button-dark'}`}>{p.cta} <SetaDireitaIcon /></PlanLink>
              </div>
              <ul className="plan-items">
                {p.items.map((item) => <li key={item}><CheckIcon className="w-4 h-4" />{item}</li>)}
              </ul>
            </article>
          ))}
        </div>
        <div className="partners-band">
          <h3>Soluções para empresas e parceiros</h3>
          {PARTNERS.map((p) => (
            <article key={p.name} className="partner-card">
              <span className="plan-tag">{p.tag}</span>
              <h4>{p.name}</h4>
              <p>{p.text}</p>
              <div className="partner-foot">
                <span>{p.note}</span>
                <PlanLink href={p.href} className="partner-link">{p.cta} <SetaDireitaIcon /></PlanLink>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function StarIcon() {
  return <svg viewBox="0 0 20 20" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.9z" /></svg>
}

const FAQ = [
  ['Funciona sem internet?', 'Sim. As anotações do leite ficam guardadas no celular e são enviadas sozinhas quando a conexão volta. O motorista faz a rota inteira sem sinal.'],
  ['Preciso instalar alguma coisa?', 'Não. Abra o site no celular ou no computador e, se quiser, toque em "Instalar app" para ter o ícone na tela inicial, como um aplicativo.'],
  ['Dá para anotar falando?', 'Sim. Toque no microfone e fale a quantidade de litros. Funciona até sem internet.'],
  ['O laticínio vê os meus dados?', 'Não. O laticínio vê só o leite que o motorista dele coletou. Animais, financeiro e estoque continuam só seus.'],
  ['Quanto custa?', 'O Anota Aí Leite é grátis. O plano Completo pode ser testado por 15 dias sem pagar; depois, o valor é combinado conforme o tamanho do rebanho. Para laticínios e veterinários, fale com a gente.'],
  ['O motorista paga alguma coisa?', 'Não. O motorista cadastrado pelo laticínio já vem incluído, e quem anota a própria rota usa o Anota Aí Leite grátis.'],
  ['Quantas pessoas da fazenda podem usar?', 'Quantas precisar. Cada pessoa tem o seu acesso, e você escolhe o que cada uma pode ver ou editar.'],
  ['Sou fornecedor. Como apareço para os produtores?', 'Faça o cadastro da empresa. Depois da aprovação, suas ofertas aparecem para os produtores da região, e quem está com o produto acabando vê primeiro.'],
]

export function FaqSection() {
  return (
    <section id="duvidas" className="landing-section landing-container faq-grid">
      <div>
        <p className="landing-eyebrow">Dúvidas frequentes</p>
        <h2>Perguntas que<br /><em>sempre aparecem.</em></h2>
      </div>
      <div className="faq-list">
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
