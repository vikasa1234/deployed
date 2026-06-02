require('dotenv').config();
const express    = require('express');
const mongoose   = require('mongoose');
const session    = require('express-session');
const MongoStore = require('connect-mongo');
const path       = require('path');
const fs         = require('fs');
const bcrypt     = require('bcryptjs');

const User    = require('./models/User');
const Project = require('./models/Project');

const app       = express();
const PORT      = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/deployed';

// MIDDLEWARE
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// SESSION
app.use(session({
  secret: process.env.SESSION_SECRET || 'vikas-secret-key-change-in-prod',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: MONGO_URI }),
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

// AUTH MIDDLEWARE
function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in first' });
  next();
}

// SERVE MAIN PAGE
app.get('/', (req, res) => {
  const viewsPath = path.join(__dirname, 'views', 'index.html');
  const rootPath  = path.join(__dirname, 'index.html');
  if (fs.existsSync(viewsPath)) return res.sendFile(viewsPath);
  if (fs.existsSync(rootPath))  return res.sendFile(rootPath);
  res.status(500).send('<h2 style="font-family:monospace;padding:40px">ERROR: views/index.html not found.</h2>');
});

// ===== AUTH ROUTES =====

// Sign in only — no public signup
app.post('/api/auth/signin', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email and password are required' });
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ error: 'Invalid email or password' });
    req.session.userId = user._id;
    res.json({ ok: true, email: user.email });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.post('/api/auth/signout', (req, res) => {
  req.session.destroy();
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = await User.findById(req.session.userId).select('email');
  res.json({ user: user ? { email: user.email } : null });
});

// ===== PROJECT ROUTES =====

app.get('/api/projects', requireAuth, async (req, res) => {
  try {
    const projects = await Project.find({ userId: req.session.userId })
      .select('name entryFile fileSize createdAt')
      .sort({ createdAt: -1 });
    res.json({ projects });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects', requireAuth, async (req, res) => {
  try {
    const { name, entryFile, htmlContent, fileSize } = req.body;
    if (!name || !htmlContent)
      return res.status(400).json({ error: 'Name and HTML content are required' });
    const project = await Project.create({
      userId: req.session.userId,
      name,
      entryFile: entryFile || 'index.html',
      htmlContent,
      fileSize: fileSize || 0
    });
    res.json({
      ok: true,
      project: {
        _id: project._id,
        name: project.name,
        entryFile: project.entryFile,
        fileSize: project.fileSize,
        createdAt: project.createdAt
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/projects/:id', requireAuth, async (req, res) => {
  try {
    const { name, entryFile, htmlContent, fileSize } = req.body;
    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, userId: req.session.userId },
      { name, entryFile, htmlContent, fileSize, updatedAt: Date.now() },
      { new: true }
    );
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ ok: true, project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/projects/:id', requireAuth, async (req, res) => {
  try {
    const result = await Project.findOneAndDelete({
      _id: req.params.id,
      userId: req.session.userId
    });
    if (!result) return res.status(404).json({ error: 'Project not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id/html', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id).select('htmlContent');
    if (!project) return res.status(404).send('<h1>Project not found</h1>');
    res.type('html').send(project.htmlContent);
  } catch (err) {
    res.status(404).send('<h1>Project not found</h1>');
  }
});

app.get('/preview/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id).select('htmlContent');
    if (!project)
      return res.status(404).send('<h1 style="font-family:monospace;color:#666;text-align:center;margin-top:100px">Project not found.</h1>');
    res.type('html').send(project.htmlContent);
  } catch (err) {
    res.status(404).send('<h1 style="font-family:monospace;color:#666;text-align:center;margin-top:100px">Invalid project ID.</h1>');
  }
});

app.get('/api/projects/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .select('name entryFile fileSize createdAt');
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// SEED: ensure vikas user exists on every startup
async function seedAdmin() {
  const email = 'vikas';
  const plain = 'Vikas@1234';
  const existing = await User.findOne({ email });
  if (!existing) {
    const hashed = await bcrypt.hash(plain, 12);
    await User.create({ email, password: hashed });
    console.log('Admin user created: vikas');
  } else {
    console.log('Admin user already exists: vikas');
  }
}

// CONNECT + START
mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    await seedAdmin();
    app.listen(PORT, () => {
      console.log('Server running at http://localhost:' + PORT);
    });
  })
  .catch(err => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
