const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;

// Собираем список всех MP3 файлов в папке (или в корне)
function getAudioFiles() {
  const dir = __dirname;
  return fs.readdirSync(dir).filter(file => file.endsWith('.mp3'));
}

let clients = [];

http.createServer((req, res) => {
  if (req.url === '/stream' || req.url === '/') {
    // Заголовки для потокового аудио
    res.writeHead(200, {
      'Content-Type': 'audio/mpeg',
      'Transfer-Encoding': 'chunked',
      'Connection': 'keep-alive',
      'Cache-Control': 'no-cache'
    });

    clients.push(res);
    req.on('close', () => {
      clients = clients.filter(client => client !== res);
    });
  } else {
    res.writeHead(404);
    res.end();
  }
}).listen(PORT, () => {
  console.log(`Radio server running on port ${PORT}`);
  startBroadcasting();
});

// Бесконечное вещание по кругу
async function startBroadcasting() {
  while (true) {
    const files = getAudioFiles();
    if (files.length === 0) {
      console.log('Загрузите MP3 файлы в репозиторий!');
      await new Promise(r => setTimeout(r, 5000));
      continue;
    }

    for (const file of files) {
      console.log(`Сейчас играет: ${file}`);
      const filePath = path.join(__dirname, file);
      const stream = fs.createReadStream(filePath, { highWaterMark: 64 * 1024 });

      for await (const chunk of stream) {
        clients.forEach(client => client.write(chunk));
        // Небольшая задержка для плавности потока
        await new Promise(r => setTimeout(r, 100)); 
      }
    }
  }
}
