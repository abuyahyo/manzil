const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const Module = require('module');
const path = require('path');

process.env.JWT_SECRET = 'socket-test-secret';

function makeIo() {
  const io = {
    middleware: null,
    connectionHandler: null,
    emitted: [],
    use(fn) { this.middleware = fn; },
    on(event, fn) {
      if (event === 'connection') this.connectionHandler = fn;
    },
    to(room) {
      return {
        emit: (event, data) => io.emitted.push({ room, event, data }),
        socketsJoin: () => {},
      };
    },
    in(room) {
      return { socketsJoin: () => io.emitted.push({ room, event: 'socketsJoin' }) };
    },
    sockets: { adapter: { rooms: new Map() }, sockets: new Map() },
  };
  return io;
}

function makeSocket(token) {
  const socket = {
    id: `socket-${Math.random()}`,
    handshake: { auth: token ? { token } : {} },
    data: {},
    rooms: new Set(['socket-room']),
    handlers: new Map(),
    emitted: [],
    middleware: null,
    use(fn) { this.middleware = fn; },
    on(event, fn) { this.handlers.set(event, fn); },
    emit(event, data) { this.emitted.push({ event, data }); },
    join(room) { this.rooms.add(room); },
    leave(room) { this.rooms.delete(room); },
  };
  return socket;
}

function loadHandler(queryImpl, subscriptionImpl = async () => true) {
  const dbPath = require.resolve('../src/config/db');
  const subscriptionPath = require.resolve('../src/controllers/subscriptionController');
  const pushPath = require.resolve('../src/controllers/pushController');
  const telegramPath = require.resolve('../src/controllers/telegramBotController');
  const saved = new Map([
    [dbPath, require.cache[dbPath]],
    [subscriptionPath, require.cache[subscriptionPath]],
    [pushPath, require.cache[pushPath]],
    [telegramPath, require.cache[telegramPath]],
  ]);
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: queryImpl } };
  require.cache[subscriptionPath] = { id: subscriptionPath, filename: subscriptionPath, loaded: true, exports: { obunaFaolmi: subscriptionImpl } };
  require.cache[pushPath] = { id: pushPath, filename: pushPath, loaded: true, exports: { yuborFoydalanuvchiga() {}, yuborRolga() {} } };
  require.cache[telegramPath] = { id: telegramPath, filename: telegramPath, loaded: true, exports: { botFoydalanuvchiga() {}, botRolga() {} } };
  delete require.cache[require.resolve('../src/socket/socketHandler')];
  const handler = require('../src/socket/socketHandler');
  return {
    handler,
    restore() {
      delete require.cache[require.resolve('../src/socket/socketHandler')];
      for (const [file, entry] of saved) {
        if (entry) require.cache[file] = entry;
        else delete require.cache[file];
      }
    },
  };
}

async function connect(handler, token) {
  const io = makeIo();
  handler(io);
  const socket = makeSocket(token);
  await new Promise((resolve, reject) => io.middleware(socket, (err) => err ? reject(err) : resolve()));
  io.connectionHandler(socket);
  return { io, socket };
}

function token(id, rol) {
  return jwt.sign({ id, rol }, process.env.JWT_SECRET);
}

test('guest socket cannot join haydovchilar', async () => {
  const loaded = loadHandler(async () => { throw new Error('guest must not query DB'); });
  try {
    const { socket } = await connect(loaded.handler);
    await socket.handlers.get('haydovchi_online')({ ism: 'Guest' });
    assert.equal(socket.rooms.has('haydovchilar'), false);
  } finally {
    loaded.restore();
  }
});

test('authenticated non-driver role cannot join haydovchilar', async () => {
  const loaded = loadHandler(async () => { throw new Error('wrong role must not query DB'); });
  try {
    const { socket } = await connect(loaded.handler, token(7, 'mijoz'));
    await socket.handlers.get('haydovchi_online')({ ism: 'Passenger' });
    assert.equal(socket.rooms.has('haydovchilar'), false);
  } finally {
    loaded.restore();
  }
});

test('targeted ride rejects a different authenticated driver', async () => {
  const loaded = loadHandler(async (sql) => {
    if (sql.includes('FROM rides')) {
      return { rows: [{ mijoz_id: 20, holat: 'kutilmoqda', maqsadli_haydovchi_id: 42, rol: 'haydovchi', ism: 'Other', tasdiqlangan: true }] };
    }
    throw new Error(`unexpected query: ${sql}`);
  });
  try {
    const { io, socket } = await connect(loaded.handler, token(41, 'haydovchi'));
    socket.join('haydovchilar');
    await socket.handlers.get('narx_taklif')({ rideId: 12, haydovchi_narx: 10000, haydovchi_id: 999, haydovchi_ism: 'forged' });
    assert.equal(io.emitted.some((x) => x.event === 'yangi_taklif'), false);
  } finally {
    loaded.restore();
  }
});

test('approved subscribed targeted driver can submit a positive bid', async () => {
  const loaded = loadHandler(async (sql) => {
    if (sql.includes('FROM rides')) {
      return { rows: [{ mijoz_id: 20, holat: 'kutilmoqda', maqsadli_haydovchi_id: 42, rol: 'haydovchi', ism: 'Real Driver', tasdiqlangan: true }] };
    }
    throw new Error(`unexpected query: ${sql}`);
  }, async () => true);
  try {
    const { io, socket } = await connect(loaded.handler, token(42, 'haydovchi'));
    socket.join('haydovchilar');
    await socket.handlers.get('narx_taklif')({ rideId: 13, haydovchi_narx: 12500, haydovchi_id: 999, haydovchi_ism: 'forged' });
    const bid = io.emitted.find((x) => x.event === 'yangi_taklif');
    assert.ok(bid);
    assert.equal(bid.data.haydovchi_id, 42);
    assert.equal(bid.data.haydovchi_ism, 'Real Driver');
    assert.equal(bid.data.haydovchi_narx, 12500);
  } finally {
    loaded.restore();
  }
});
