// A tiny fake of the OpenAI API, for testing the AI screens without a key or any cost.
//   node scripts/mock-openai.mjs            (listens on :3999)
// Then start the app with:
//   OPENAI_API_KEY=sk-mock OPENAI_BASE_URL=http://localhost:3999/v1 npm start
import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT || 3999);

function organized(text) {
  const lower = text.toLowerCase();
  const problems = [];
  if (lower.includes('fever')) problems.push({ title: 'Fever', detail: 'Mentioned in the notes', category: 'fever', severity: 'medium' });
  if (lower.includes('cough')) problems.push({ title: 'Cough', detail: 'Mentioned in the notes', category: 'breathing', severity: 'low' });
  if (!problems.length) problems.push({ title: 'General check-up', detail: '', category: 'other', severity: 'low' });
  return {
    title: `Mock notes: ${text.trim().split(/\s+/).slice(0, 4).join(' ')}`,
    summary: 'A mock summary of the pasted text.',
    patient: { name: /ali/i.test(text) ? 'Ali' : '', age: '7', gender: '', contact: '', visitDate: '', doctor: 'Dr Sara', place: '' },
    problems,
    medicines: [{ name: 'Paracetamol', dose: '5 ml', instructions: 'every 6 hours' }],
    notes: [{ heading: 'Doctor said', text: 'Rest and plenty of fluids.' }],
    actionItems: [{ text: 'Come back on Sunday if the fever stays', due: 'Sunday' }],
    questions: ['Can he go to school?'],
  };
}

http
  .createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    if (req.headers.authorization !== 'Bearer sk-mock') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end('{"error":{"message":"bad key"}}');
    }
    const body = raw ? JSON.parse(raw) : {};
    if (req.url?.endsWith('/audio/speech')) {
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
      return res.end(Buffer.from([0xff, 0xfb, 0x90, 0x00, 0, 0, 0, 0]));
    }
    if (req.url?.endsWith('/chat/completions')) {
      const user = body.messages.at(-1).content;
      const content = body.response_format
        ? JSON.stringify(organized(user))
        : `Mock answer. The records say: ${body.messages[0].content.includes('Penicillin') ? 'Penicillin allergy noted.' : 'nothing special.'}`;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content } }] }));
    }
    res.writeHead(404);
    res.end();
  })
  .listen(PORT, () => console.log(`mock OpenAI on :${PORT}`));
