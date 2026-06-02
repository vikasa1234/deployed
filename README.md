# Deployed Platform

Private frontend hosting platform. Only one user: vikas.

## Login Credentials
- Username: vikas
- Password: Vikas@1234

## Project Structure
```
fullproject/
├── server.js          <- Express backend + API routes
├── package.json
├── render.yaml        <- Render.com auto-deploy config
├── .env               <- Fill in your MongoDB URI
├── .gitignore
├── models/
│   ├── User.js
│   └── Project.js
├── views/
│   └── index.html     <- Frontend UI
└── public/
    └── app.js         <- Frontend JS
```

## Run Locally

1. Edit .env — add your MongoDB Atlas URI
2. npm install
3. node server.js
4. Open http://localhost:3000

## Deploy to Render (Free Hosting with public URLs)

### Step 1 — MongoDB Atlas (free database)
1. Go to https://mongodb.com/atlas
2. Create free M0 cluster
3. Database Access -> add user + password
4. Network Access -> Add 0.0.0.0/0
5. Connect -> Drivers -> copy connection string

### Step 2 — Push to GitHub
```
git init
git add .
git commit -m "initial"
git remote add origin https://github.com/YOURNAME/deployed-platform.git
git push -u origin main
```

### Step 3 — Deploy on Render
1. Go to https://render.com -> New -> Web Service
2. Connect your GitHub repo
3. Build Command: npm install
4. Start Command: node server.js
5. Add Environment Variables:
   MONGODB_URI = your Atlas connection string
   SESSION_SECRET = vikas-super-secret-key-2024
   NODE_ENV = production
6. Deploy

Your app will be live at: https://your-app-name.onrender.com
All /preview/:id URLs will work from any device, any network.
