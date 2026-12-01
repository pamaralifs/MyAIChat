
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
import OpenAI from 'openai';

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY,
});

// -------------
 // ** Routes **
// -------------
// Route to retrieve the list of models installed in the local Ollama instance
// In portuguese: Rota para obter a lista dos modelos instalados no Ollama local
app.get('/models', async (req, res) => {
  try {
    // const ollamaHost = process.env.LLM_BASE_URL.replace(/\/v1\/?$/, '');
    // const response = await fetch(`${ollamaHost}/api/tags`); // `tags`Only works with Ollama API, not with OpenAI API (In portuguese: `tags`Funciona apenas com a API do Ollama, não com a API da OpenAI)
    // const data = await response.json();

    // const modelos = data.models ? data.models.map((m) => m.name) : [];
    // res.json({ modelos, padrao: process.env.LLM_MODEL });
        const lista = await openai.models.list();
    // Filtra apenas os modelos de chat (GPT) para não poluir a lista com modelos de áudio/imagem
    const modelos = lista.data
      .map((m) => m.id)
      .filter((id) => id.startsWith('gpt-'));

    res.json({ modelos, padrao: process.env.LLM_MODEL });
  } catch (error) {
    // res.json({ modelos: [process.env.LLM_MODEL], padrao: process.env.LLM_MODEL });
    res.json({ modelos: [process.env.LLM_MODEL], padrao: process.env.LLM_MODEL });
  }
});

// Route for chat with streaming responses
// In portuguese: Rota do chat com streaming de respostas
app.post('/chat', async (req, res) => {
  try {
    // Receives the history and the selected model
    const { messages, model } = req.body; // In portuguese: Recebe o histórico e o modelo selecionado
    const modeloEscolhido = model || process.env.LLM_MODEL;

    // Sets the HTTP headers for continuous transmission (streaming)
    // In portuguese: Configura os cabeçalhos HTTP para envio contínuo (Streaming)
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');

    const stream = await openai.chat.completions.create({
      model: modeloEscolhido,
      messages,
      // think: false,  D'ont work with OpenAI API, but works with Ollama API (In portuguese: Não funciona com a API da OpenAI, mas funciona com a API do Ollama)
      stream: true,
    });

    for await (const chunk of stream) {
      const texto = chunk.choices[0]?.delta?.content || '';
      // Sends each piece immediately to the browser
      res.write(texto); //In portuguese: Envia cada pedaço imediatamente para o navegador
    }
    // Ends the stream when the model finishes
    // In portuguese: Encerra a transmissão quando o modelo termina
    res.end(); 
  } catch (error) {
    console.error('Erro na API:', error);
    res.status(500).end('Erro ao conectar com o modelo.');
  }
});

// ---------------
// Starting server
// ---------------
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
