const express = require("express");
const cors = require("cors");
const fs = require("fs/promises");
const path = require("path");

const app = express();
const PORT = 3001;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "fertilizers.json");

app.use(cors());
app.use(express.json());

async function ensureDataFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, "[]", "utf-8");
  }
}

async function readItems() {
  await ensureDataFile();
  const content = await fs.readFile(DATA_FILE, "utf-8");
  return JSON.parse(content);
}

async function writeItems(items) {
  await fs.writeFile(DATA_FILE, JSON.stringify(items, null, 2), "utf-8");
}

function toId() {
  return `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

app.get("/api/fertilizers", async (_req, res) => {
  const items = await readItems();
  res.json(items);
});

app.post("/api/fertilizers", async (req, res) => {
  const { name, type, stockKg, thresholdKg, frequencyDays, note } = req.body;
  if (!name || !type) {
    return res.status(400).json({ message: "name and type are required" });
  }

  const items = await readItems();
  const item = {
    id: toId(),
    name,
    type,
    stockKg: Number(stockKg) || 0,
    thresholdKg: Number(thresholdKg) || 0,
    frequencyDays: Number(frequencyDays) || 0,
    note: note || "",
    lastAppliedAt: null,
    createdAt: new Date().toISOString(),
  };

  items.push(item);
  await writeItems(items);
  res.status(201).json(item);
});

app.put("/api/fertilizers/:id", async (req, res) => {
  const { id } = req.params;
  const items = await readItems();
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ message: "item not found" });
  }

  items[index] = {
    ...items[index],
    ...req.body,
    stockKg: Number(req.body.stockKg ?? items[index].stockKg) || 0,
    thresholdKg: Number(req.body.thresholdKg ?? items[index].thresholdKg) || 0,
    frequencyDays:
      Number(req.body.frequencyDays ?? items[index].frequencyDays) || 0,
  };

  await writeItems(items);
  res.json(items[index]);
});

app.delete("/api/fertilizers/:id", async (req, res) => {
  const { id } = req.params;
  const items = await readItems();
  const filtered = items.filter((item) => item.id !== id);
  if (filtered.length === items.length) {
    return res.status(404).json({ message: "item not found" });
  }
  await writeItems(filtered);
  res.status(204).send();
});

app.post("/api/fertilizers/:id/apply", async (req, res) => {
  const { id } = req.params;
  const { usedKg } = req.body;
  const used = Number(usedKg) || 0;
  if (used <= 0) {
    return res.status(400).json({ message: "usedKg should be greater than 0" });
  }

  const items = await readItems();
  const target = items.find((item) => item.id === id);
  if (!target) {
    return res.status(404).json({ message: "item not found" });
  }

  target.stockKg = Math.max(0, Number(target.stockKg) - used);
  target.lastAppliedAt = new Date().toISOString();
  await writeItems(items);
  res.json(target);
});

app.listen(PORT, async () => {
  await ensureDataFile();
  console.log(`API running at http://localhost:${PORT}`);
});
