<script setup>
import { computed, onMounted, reactive, ref } from "vue";

const API_BASE = "http://localhost:3001/api/fertilizers";
const items = ref([]);
const loading = ref(false);
const editingId = ref("");
const applyAmount = reactive({});

const form = reactive({
  name: "",
  type: "复合肥",
  stockKg: 0,
  thresholdKg: 5,
  frequencyDays: 14,
  note: "",
});

const lowStockCount = computed(
  () => items.value.filter((item) => item.stockKg <= item.thresholdKg).length
);

async function loadItems() {
  loading.value = true;
  const res = await fetch(API_BASE);
  items.value = await res.json();
  loading.value = false;
}

async function addItem() {
  if (!form.name.trim()) return;
  await fetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });
  Object.assign(form, {
    name: "",
    type: "复合肥",
    stockKg: 0,
    thresholdKg: 5,
    frequencyDays: 14,
    note: "",
  });
  await loadItems();
}

function startEdit(item) {
  editingId.value = item.id;
}

async function saveEdit(item) {
  await fetch(`${API_BASE}/${item.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
  editingId.value = "";
  await loadItems();
}

async function removeItem(id) {
  await fetch(`${API_BASE}/${id}`, { method: "DELETE" });
  await loadItems();
}

async function applyFertilizer(item) {
  const usedKg = Number(applyAmount[item.id]) || 0;
  if (usedKg <= 0) return;
  await fetch(`${API_BASE}/${item.id}/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usedKg }),
  });
  applyAmount[item.id] = 0;
  await loadItems();
}

onMounted(loadItems);
</script>

<template>
  <main class="container">
    <header class="header">
      <h1>植物肥料管理系统</h1>
      <p>库存预警数量：{{ lowStockCount }}</p>
    </header>

    <section class="card">
      <h2>新增肥料</h2>
      <div class="grid">
        <input v-model="form.name" placeholder="肥料名称" />
        <select v-model="form.type">
          <option>复合肥</option>
          <option>氮肥</option>
          <option>磷肥</option>
          <option>钾肥</option>
          <option>有机肥</option>
        </select>
        <input v-model.number="form.stockKg" type="number" placeholder="库存(kg)" />
        <input v-model.number="form.thresholdKg" type="number" placeholder="预警(kg)" />
        <input v-model.number="form.frequencyDays" type="number" placeholder="施肥周期(天)" />
        <input v-model="form.note" placeholder="备注" />
      </div>
      <button @click="addItem">添加</button>
    </section>

    <section class="card">
      <h2>肥料列表</h2>
      <p v-if="loading">加载中...</p>
      <table v-else>
        <thead>
          <tr>
            <th>名称</th>
            <th>类型</th>
            <th>库存(kg)</th>
            <th>预警(kg)</th>
            <th>周期(天)</th>
            <th>最近施肥</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id" :class="{ warn: item.stockKg <= item.thresholdKg }">
            <td>
              <input v-if="editingId === item.id" v-model="item.name" />
              <span v-else>{{ item.name }}</span>
            </td>
            <td>
              <input v-if="editingId === item.id" v-model="item.type" />
              <span v-else>{{ item.type }}</span>
            </td>
            <td>
              <input v-if="editingId === item.id" v-model.number="item.stockKg" type="number" />
              <span v-else>{{ item.stockKg }}</span>
            </td>
            <td>
              <input v-if="editingId === item.id" v-model.number="item.thresholdKg" type="number" />
              <span v-else>{{ item.thresholdKg }}</span>
            </td>
            <td>
              <input v-if="editingId === item.id" v-model.number="item.frequencyDays" type="number" />
              <span v-else>{{ item.frequencyDays }}</span>
            </td>
            <td>{{ item.lastAppliedAt ? new Date(item.lastAppliedAt).toLocaleString() : "无" }}</td>
            <td class="actions">
              <button v-if="editingId !== item.id" @click="startEdit(item)">编辑</button>
              <button v-else @click="saveEdit(item)">保存</button>
              <button @click="removeItem(item.id)">删除</button>
              <input v-model.number="applyAmount[item.id]" type="number" placeholder="本次用量" />
              <button @click="applyFertilizer(item)">记录施肥</button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </main>
</template>
