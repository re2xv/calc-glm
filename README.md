# 🧮 Calculator

A clean, fast, keyboard-friendly calculator built with **plain HTML, CSS, and JavaScript** — no frameworks, no build step, no dependencies.

![Calculator](https://img.shields.io/badge/HTML%2FCSS%2FJS-vanilla-orange)

## ✨ Features

- **Full arithmetic** — `+ − × ÷`, percent, decimals, sign toggle, backspace
- **Scientific functions** — `√` `x²` `1/x` `x!` (factorial)
- **History panel** — every calculation is recorded; click any entry to reuse its result
- **Keyboard support** — type numbers, operators, `Enter`, `Esc`, `Backspace`
- **Light & dark mode** — toggle in the header, remembers your choice
- **Responsive** — works on phones, tablets, and desktops
- **Persistent history** — saved in your browser via `localStorage`

## 📁 Files

```
website/
├── index.html       # The page structure
├── calculator.css   # All styling (light/dark themes, responsive layout)
└── calculator.js    # All calculator logic (state, rendering, keyboard, history)
```

That's it — three files, no `node_modules`, no build process.

## 🚀 Deploy to GitHub Pages

### Option A — Upload these files

1. Create a new repository on GitHub (e.g. `calculator`)
2. Upload all three files (`index.html`, `calculator.css`, `calculator.js`) to the **root** of the repo
3. Go to **Settings → Pages**
4. Under **Source**, select **Deploy from a branch**
5. Choose branch **`main`** and folder **`/ (root)`**
6. Click **Save** — your site goes live at `https://<your-username>.github.io/calculator/` in ~1 minute

### Option B — Clone & push

```bash
git clone https://github.com/<your-username>/calculator.git
cd calculator
# copy the three files from this folder into the repo root
git add .
git commit -m "Add calculator"
git push
```
Then enable Pages as described above.

### Option C — Use the `docs` folder

If you want to keep these files separate from other repo content, put them in a `docs/` folder instead of the root, then in **Settings → Pages** select folder **`/docs`**.

## 💻 Run locally

No server needed — just open `index.html` in your browser. Or serve it with any static server:

```bash
# Python
python3 -m http.server 8000

# Node (http-server)
npx http-server

# Then visit http://localhost:8000
```

## ⌨️ Keyboard shortcuts

| Key | Action |
|-----|--------|
| `0`–`9` | Enter digits |
| `.` | Decimal point |
| `+` `−` `*` `/` | Operators |
| `Enter` or `=` | Equals |
| `Backspace` | Delete last digit |
| `Esc` | All clear |
| `%` | Percent |

## 🛠️ Customization

- **Colors**: edit the CSS variables in `:root` and `[data-theme="dark"]` at the top of `calculator.css`
- **Accent color**: change `--amber` / `--amber-hover` / `--amber-eq`
- **History limit**: change `HISTORY_LIMIT` near the top of `calculator.js`

## 📝 License

MIT — do whatever you like.
