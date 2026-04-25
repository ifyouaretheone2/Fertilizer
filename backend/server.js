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

app.get("/api/fertilizers", async (req, res) => {
  let items = await readItems();
  const { name, type, lowStock, sortBy, sortOrder } = req.query;

  if (name) {
    const searchTerm = name.toLowerCase();
    items = items.filter((item) => item.name.toLowerCase().includes(searchTerm));
  }

  if (type) {
    items = items.filter((item) => item.type === type);
  }

  if (lowStock === "true") {
    items = items.filter((item) => item.stockKg <= item.thresholdKg);
  }

  if (sortBy) {
    const order = sortOrder === "desc" ? -1 : 1;
    items.sort((a, b) => {
      switch (sortBy) {
        case "stockKg":
          return (a.stockKg - b.stockKg) * order;
        case "createdAt":
          return (new Date(a.createdAt) - new Date(b.createdAt)) * order;
        case "lastAppliedAt":
          if (!a.lastAppliedAt && !b.lastAppliedAt) return 0;
          if (!a.lastAppliedAt) return 1 * order;
          if (!b.lastAppliedAt) return -1 * order;
          return (new Date(a.lastAppliedAt) - new Date(b.lastAppliedAt)) * order;
        default:
          return 0;
      }
    });
  }

  res.json(items);
});

app.post("/api/fertilizers", async (req, res) => {
  const { name, type, stockKg, thresholdKg, frequencyDays, note } = req.body;
  if (!name || !name.trim() || !type) {
    return res.status(400).json({ message: "name and type are required" });
  }

  const stock = Number(stockKg) || 0;
  const threshold = Number(thresholdKg) || 0;

  if (stock < 0) {
    return res.status(400).json({ message: "stock cannot be negative" });
  }

  if (threshold < 0) {
    return res.status(400).json({ message: "threshold cannot be negative" });
  }

  const items = await readItems();
  const existingItem = items.find((item) => item.name.toLowerCase() === name.toLowerCase().trim());
  if (existingItem) {
    return res.status(400).json({ message: "fertilizer name already exists" });
  }

  const item = {
    id: toId(),
    name: name.trim(),
    type,
    stockKg: stock,
    thresholdKg: threshold,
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

  const updatedItem = {
    ...items[index],
    ...req.body,
  };

  if (updatedItem.name && !updatedItem.name.trim()) {
    return res.status(400).json({ message: "name cannot be empty" });
  }

  const stock = Number(updatedItem.stockKg);
  const threshold = Number(updatedItem.thresholdKg);

  if (stock < 0) {
    return res.status(400).json({ message: "stock cannot be negative" });
  }

  if (threshold < 0) {
    return res.status(400).json({ message: "threshold cannot be negative" });
  }

  if (updatedItem.name) {
    const duplicateItem = items.find(
      (item) =>
        item.id !== id &&
        item.name.toLowerCase() === updatedItem.name.toLowerCase().trim()
    );
    if (duplicateItem) {
      return res.status(400).json({ message: "fertilizer name already exists" });
    }
  }

  items[index] = {
    ...items[index],
    ...req.body,
    stockKg: stock,
    thresholdKg: threshold,
    frequencyDays: Number(updatedItem.frequencyDays) || 0,
    name: updatedItem.name ? updatedItem.name.trim() : items[index].name,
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
