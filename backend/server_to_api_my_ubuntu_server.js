//------------------------------------------------------
// Federal Institute of Sergipe (IFS) - Aracaju Campus
// National Science and Technology Week/2026 (SNCT/2026)
// November / 2026
//------------------------------------------------------
// ****  Node Express API ****
// Backend for MyIAChat (My Vanilla JavaScript Chat AI)
// Developed by Professor Paulo do Amaral
// Note: Some string constants and variable identifier 
// names are in portuguese.
//------------------------------------------------------
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

// Cleans the base URL removing trailing /v1 or slashes to build custom FastAPI routes
// In portuguese: Limpa a URL base removendo /v1 ou barras no final para montar as rotas do FastAPI
const BASE_URL = (process.env.LLM_BASE_URL || 'https://pauloamaral.pro.br').replace(/\/v1\/?$/, '');
const API_KEY = process.env.LLM_API_KEY;
const DEFAULT_MODEL = process.env.LLM_MODEL || 'lfm3:1.7b_Q4_K_M-from_gguf';

// -------------
// ** Routes **
// -------------
// Route to retrieve the list of models installed in the remote Ubuntu Ollama instance
// In portuguese: Rota para obter a lista dos modelos instalados no Ollama remoto do Ubuntu
app.get('/models', async (req, res) => {
  try {
    // Queries the /v1/models endpoint protected by Bearer token on the Ubuntu FastAPI server
    // In portuguese: Consulta o endpoint /v1/models protegido por token Bearer no servidor FastAPI do Ubuntu
    const response = await fetch(`${BASE_URL}/v1/models`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    // Supports both FastAPI custom format ({ models: [...] }) and Ollama native format ({ models: [{ name }] })
    // In portuguese: Suporta tanto o formato personalizado do FastAPI ({ models: [...] }) quanto o formato nativo do Ollama ({ models: [{ name }] })
    let modelos = [];
    if (Array.isArray(data.models)) {
      modelos = data.models.map((m) => (typeof m === 'string' ? m : m.name));
    } else if (Array.isArray(data.data)) {
      modelos = data.data.map((m) => m.id);
    }

    if (modelos.length === 0) {
      modelos = [DEFAULT_MODEL];
    }

    res.json({ modelos, padrao: DEFAULT_MODEL });
  } catch (error) {
    // Fallback: returns the default model from .env if the remote endpoint is unavailable
    // In portuguese: Fallback: retorna o modelo padrão do .env caso o endpoint remoto esteja indisponível
    console.warn('Aviso ao listar modelos remotos, usando padrão do .env:', error.message);
    res.json({ modelos: [DEFAULT_MODEL], padrao: DEFAULT_MODEL });
  }
});

// Route for chat with streaming responses
// In portuguese: Rota do chat com streaming de respostas
app.post('/chat', async (req, res) => {
  try {
    // Receives the message history and the selected model from the frontend
    // In portuguese: Recebe o histórico de mensagens e o modelo selecionado pelo frontend
    const { messages, model } = req.body;
    const modeloEscolhido = model || DEFAULT_MODEL;

    // Sets the HTTP headers for continuous transmission (streaming)
    // In portuguese: Configura os cabeçalhos HTTP para envio contínuo (Streaming)
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');

    // Sends the request to the secured FastAPI streaming endpoint on Ubuntu
    // In portuguese: Envia a requisição para o endpoint seguro de streaming do FastAPI no Ubuntu
    const response = await fetch(`${BASE_URL}/v1/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: modeloEscolhido,
        messages,
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok || !response.body) {
      const errorDetails = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorDetails}`);
    }

    // Reads the NDJSON stream from Ollama/FastAPI chunk by chunk
    // In portuguese: Lê o fluxo NDJSON do Ollama/FastAPI pedaço por pedaço
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const linhas = buffer.split('\n');
      buffer = linhas.pop() || '';

      for (const linha of linhas) {
        if (!linha.trim()) continue;
        const json = JSON.parse(linha);
        const texto = json.message?.content || '';
        if (texto) {
          // Sends each text piece immediately to the browser
          // In portuguese: Envia cada pedaço de texto imediatamente para o navegador
          res.write(texto);
        }
      }
    }

    // Ends the stream when the model finishes generating
    // In portuguese: Encerra a transmissão quando o modelo termina de gerar
    res.end();
  } catch (error) {
    console.error('Erro na API:', error);
    if (!res.headersSent) {
      res.status(500).end('Erro ao conectar com o modelo.');
    } else {
      res.end();
    }
  }
});

// ---------------
// Starting server
// ---------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  console.log(`Conectado ao servidor remoto: ${BASE_URL}`);
});
