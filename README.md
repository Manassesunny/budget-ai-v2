# Budget.AI 💰

An AI-powered bank statement analyser. Upload your CSV → AI categorises every transaction → instant dashboard.

---

## Deploy to Vercel (5 minutes)

### Step 1 — Get your Anthropic API key
1. Go to [console.anthropic.com](https://console.anthropic.com/)
2. Sign up / log in
3. Click **API Keys** → **Create Key**
4. Copy the key (starts with `sk-ant-...`) — save it somewhere safe

### Step 2 — Put the code on GitHub
1. Go to [github.com](https://github.com) and sign up (free)
2. Click **New repository** → name it `budget-ai` → **Create repository**
3. Upload all these project files to the repo (drag & drop in the GitHub UI)

### Step 3 — Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) and sign up with your GitHub account
2. Click **Add New Project**
3. Select your `budget-ai` repository → click **Import**
4. Before clicking Deploy, go to **Environment Variables** and add:
   - Name: `ANTHROPIC_API_KEY`
   - Value: your key from Step 1
5. Click **Deploy**
6. Wait ~1 minute → Vercel gives you a live URL like `budget-ai.vercel.app`

That's it! Share the link with anyone.

---

## Run locally (optional)

```bash
# Install dependencies
npm install

# Create your local env file
cp .env.example .env.local
# Edit .env.local and add your real ANTHROPIC_API_KEY

# Start the dev server
npm run dev

# Open http://localhost:3000
```

---

## How it works

1. You upload a bank CSV (Monzo, Starling, Barclays, Revolut, HSBC etc.)
2. The app sends transaction descriptions to Claude AI via a secure server-side API route
3. Claude categorises each transaction (Groceries, Transport, Dining, etc.)
4. You get an instant spending dashboard

**Your data is never stored** — it's processed in memory and discarded.

---

## Project structure

```
budget-app/
├── src/app/
│   ├── page.js              # Home page
│   ├── layout.js            # App shell
│   ├── BudgetTool.js        # Main UI component
│   └── api/categorise/
│       └── route.js         # Secure API route (calls Anthropic)
├── .env.example             # Template for your API key
├── .gitignore               # Keeps your key out of Git
└── package.json
```
