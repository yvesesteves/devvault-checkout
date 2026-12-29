import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const products = [
  {
    slug: 'arquitetura-nodejs-producao',
    name: 'Arquitetura Node.js em Produção',
    tagline: 'Guia prático de APIs escaláveis, observabilidade e segurança.',
    description:
      'E-book completo com padrões reais de arquitetura em camadas, idempotência, filas, testes automatizados e deploy com Docker na AWS.',
    category: 'E-book',
    priceCents: 7990,
    imageUrl:
      'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80',
    features: [
      '220 páginas em PDF e EPUB',
      'Repositório com código-fonte completo',
      'Checklist de segurança para APIs REST',
      'Atualizações vitalícias incluídas',
    ],
  },
  {
    slug: 'boilerplate-saas-fullstack',
    name: 'Boilerplate SaaS Full Stack',
    tagline: 'Base pronta em Node.js, TypeScript, React e PostgreSQL.',
    description:
      'Template profissional com autenticação JWT, controle de permissões, webhooks de pagamento, Docker Compose e pipeline CI no GitHub Actions.',
    category: 'Template',
    priceCents: 18900,
    imageUrl:
      'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=900&q=80',
    features: [
      'Monorepo organizado (API + Web)',
      'Migrations Prisma + Docker Compose',
      'Camada de pagamentos desacoplada',
      'Licença comercial para projetos ilimitados',
    ],
  },
  {
    slug: 'workshop-integracoes-pagamentos',
    name: 'Workshop: Pagamentos e Webhooks',
    tagline: 'Domine checkouts seguros, idempotência e conciliação.',
    description:
      'Aulas gravadas cobrindo fluxo de PIX e cartão, tratamento de falhas de rede, validação de assinaturas de webhook e prevenção de cobrança duplicada.',
    category: 'Curso',
    priceCents: 14900,
    imageUrl:
      'https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=900&q=80',
    features: [
      '8 horas de aulas práticas gravadas',
      'Simulação de cenários de erro e retry',
      'Projeto final com testes de integração',
      'Certificado de conclusão',
    ],
  },
  {
    slug: 'pack-sql-performance-postgresql',
    name: 'Pack SQL & Tuning em PostgreSQL',
    tagline: 'Consultas analíticas, índices e modelagem de alta performance.',
    description:
      'Coleção de estudos de caso práticos ensinando EXPLAIN ANALYZE, índices compostos, locks, transações ACID e modelagem relacional para sistemas financeiros.',
    category: 'E-book',
    priceCents: 5990,
    imageUrl:
      'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=900&q=80',
    features: [
      '40 scripts SQL comentados',
      'Guia visual de leitura do EXPLAIN ANALYZE',
      'Exercícios com base de dados realista',
      'Acesso imediato após aprovação',
    ],
  },
  {
    slug: 'mentoria-code-review-carreira',
    name: 'Mentoria Técnica & Code Review',
    tagline: 'Sessão individual de 60 minutos focada em arquitetura e portfólio.',
    description:
      'Análise ao vivo do seu repositório GitHub, revisão de decisões técnicas de backend/frontend e plano de evolução para entrevistas técnicas.',
    category: 'Mentoria',
    priceCents: 24900,
    imageUrl:
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80',
    features: [
      '1 hora de call individual gravada',
      'Feedback escrito sobre código e arquitetura',
      'Simulação rápida de perguntas técnicas',
      'Agendamento flexível em até 30 dias',
    ],
  },
];

async function main() {
  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }
  console.log(`Seed concluído: ${products.length} produtos digitais sincronizados.`);
}

main()
  .catch((error) => {
    console.error('Erro ao executar seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
