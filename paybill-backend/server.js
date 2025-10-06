const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Configuração do PostgreSQL (Railway gratuito)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/paybill_free',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// ===== ROUTES =====

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'PayBill Backend FREE está rodando!',
    timestamp: new Date().toISOString()
  });
});

// ===== MESAS =====

// Listar todas as mesas
app.get('/api/mesas', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM mesas ORDER BY numero');
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar mesas:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Buscar mesa específica
app.get('/api/mesas/:numero', async (req, res) => {
  const { numero } = req.params;
  try {
    const result = await pool.query('SELECT * FROM mesas WHERE numero = $1', [numero]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Mesa não encontrada' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar mesa:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar status da mesa
app.put('/api/mesas/:numero', async (req, res) => {
  const { numero } = req.params;
  const { status, total } = req.body;
  
  try {
    const result = await pool.query(
      'UPDATE mesas SET status = $1, total = $2, updated_at = NOW() WHERE numero = $3 RETURNING *',
      [status, total, numero]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Mesa não encontrada' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao atualizar mesa:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ===== PEDIDOS =====

// Listar pedidos de uma mesa
app.get('/api/mesas/:numero/pedidos', async (req, res) => {
  const { numero } = req.params;
  try {
    const result = await pool.query(`
      SELECT p.* FROM pedidos p 
      JOIN mesas m ON p.mesa_id = m.id 
      WHERE m.numero = $1 
      ORDER BY p.created_at DESC
    `, [numero]);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Erro ao buscar pedidos:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ===== CLIENTES =====

// Registrar cliente
app.post('/api/clientes', async (req, res) => {
  const { cpf, nome, mesa_numero } = req.body;
  
  try {
    // Verificar se a mesa existe
    const mesaResult = await pool.query('SELECT id FROM mesas WHERE numero = $1', [mesa_numero]);
    if (mesaResult.rows.length === 0) {
      return res.status(404).json({ error: 'Mesa não encontrada' });
    }
    
    const mesa_id = mesaResult.rows[0].id;
    
    // Inserir ou atualizar cliente
    const result = await pool.query(`
      INSERT INTO clientes (cpf, nome, mesa_id) 
      VALUES ($1, $2, $3) 
      ON CONFLICT (cpf) DO UPDATE SET 
        nome = EXCLUDED.nome,
        mesa_id = EXCLUDED.mesa_id,
        updated_at = NOW()
      RETURNING *
    `, [cpf, nome, mesa_id]);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Erro ao registrar cliente:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ===== PAGAMENTOS =====

// Criar pagamento PIX (sandbox)
app.post('/api/pagamentos/pix', async (req, res) => {
  const { valor, cpf, mesa_numero } = req.body;
  
  try {
    // Simular criação de PIX no sandbox
    const pixData = {
      id: `pix_${Date.now()}`,
      valor: parseFloat(valor),
      cpf,
      mesa_numero,
      status: 'pending',
      qr_code: `00020126580014BR.GOV.BCB.PIX013636c7f4e5-6bfs-4f4c-b7c8-${Date.now()}5204000053039865402${valor}5925PayBill Restaurante Demo6014BELO HORIZONTE62070503***6304`,
      expires_at: new Date(Date.now() + 10 * 60 * 1000) // 10 minutos
    };
    
    // Salvar no banco
    const result = await pool.query(`
      INSERT INTO pagamentos (external_id, valor, cpf, mesa_numero, tipo, status, qr_code, expires_at)
      VALUES ($1, $2, $3, $4, 'pix', $5, $6, $7)
      RETURNING *
    `, [pixData.id, pixData.valor, cpf, mesa_numero, pixData.status, pixData.qr_code, pixData.expires_at]);
    
    res.status(201).json({
      ...result.rows[0],
      qr_code_base64: `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==`
    });
  } catch (error) {
    console.error('Erro ao criar PIX:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Verificar status do pagamento
app.get('/api/pagamentos/:id/status', async (req, res) => {
  const { id } = req.params;
  
  try {
    const result = await pool.query('SELECT * FROM pagamentos WHERE external_id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pagamento não encontrado' });
    }
    
    const pagamento = result.rows[0];
    
    // Simular aprovação automática após 5 segundos (sandbox)
    if (pagamento.status === 'pending' && 
        new Date() - new Date(pagamento.created_at) > 5000) {
      
      await pool.query(
        'UPDATE pagamentos SET status = $1, paid_at = NOW() WHERE id = $2',
        ['approved', pagamento.id]
      );
      
      pagamento.status = 'approved';
      pagamento.paid_at = new Date();
    }
    
    res.json({
      id: pagamento.external_id,
      status: pagamento.status,
      valor: pagamento.valor,
      paid_at: pagamento.paid_at
    });
  } catch (error) {
    console.error('Erro ao verificar pagamento:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ===== DASHBOARD STATS =====

// Estatísticas do dashboard
app.get('/api/dashboard/stats', async (req, res) => {
  try {
    const [mesasResult, pedidosResult, pagamentosResult] = await Promise.all([
      pool.query('SELECT status, COUNT(*) as count FROM mesas GROUP BY status'),
      pool.query("SELECT COUNT(*) as total FROM pedidos WHERE DATE(created_at) = CURRENT_DATE"),
      pool.query("SELECT COUNT(*) as total, COALESCE(SUM(valor), 0) as receita FROM pagamentos WHERE status = 'approved' AND DATE(created_at) = CURRENT_DATE")
    ]);
    
    const mesas = mesasResult.rows.reduce((acc, row) => {
      acc[row.status] = parseInt(row.count);
      return acc;
    }, {});
    
    res.json({
      mesas: {
        ocupadas: mesas.ocupada || 0,
        disponíveis: mesas.disponível || 0,
        pagando: mesas.pagando || 0
      },
      pedidos_hoje: parseInt(pedidosResult.rows[0].total),
      pagamentos_hoje: parseInt(pagamentosResult.rows[0].total),
      receita_hoje: parseFloat(pagamentosResult.rows[0].receita)
    });
  } catch (error) {
    console.error('Erro ao buscar estatísticas:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// ===== INICIALIZAÇÃO =====

// Criar tabelas se não existirem
async function initDatabase() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mesas (
        id SERIAL PRIMARY KEY,
        numero INTEGER UNIQUE NOT NULL,
        status VARCHAR(20) DEFAULT 'disponível',
        total DECIMAL(10,2) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS pedidos (
        id SERIAL PRIMARY KEY,
        mesa_id INTEGER REFERENCES mesas(id),
        item VARCHAR(100) NOT NULL,
        valor DECIMAL(10,2) NOT NULL,
        quantidade INTEGER DEFAULT 1,
        status VARCHAR(20) DEFAULT 'pendente',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS clientes (
        id SERIAL PRIMARY KEY,
        cpf VARCHAR(14) UNIQUE NOT NULL,
        nome VARCHAR(100),
        mesa_id INTEGER REFERENCES mesas(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS pagamentos (
        id SERIAL PRIMARY KEY,
        external_id VARCHAR(100) UNIQUE NOT NULL,
        valor DECIMAL(10,2) NOT NULL,
        cpf VARCHAR(14),
        mesa_numero INTEGER,
        tipo VARCHAR(20) NOT NULL,
        status VARCHAR(20) DEFAULT 'pending',
        qr_code TEXT,
        expires_at TIMESTAMP,
        paid_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Inserir dados de exemplo se as tabelas estiverem vazias
    const mesasCount = await pool.query('SELECT COUNT(*) FROM mesas');
    if (parseInt(mesasCount.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO mesas (numero, status, total) VALUES
        (1, 'disponível', 0),
        (2, 'ocupada', 89.50),
        (3, 'disponível', 0),
        (4, 'disponível', 0),
        (5, 'pagando', 57.86),
        (6, 'disponível', 0),
        (7, 'disponível', 0),
        (8, 'ocupada', 156.40),
        (9, 'disponível', 0),
        (10, 'disponível', 0);
      `);
      
      console.log('✅ Dados de exemplo inseridos!');
    }
    
    console.log('✅ Database inicializado com sucesso!');
  } catch (error) {
    console.error('❌ Erro ao inicializar database:', error);
  }
}

// Iniciar servidor
app.listen(PORT, async () => {
  console.log(`🚀 PayBill Backend FREE rodando na porta ${PORT}`);
  console.log(`🌐 Health check: http://localhost:${PORT}/health`);
  await initDatabase();
});