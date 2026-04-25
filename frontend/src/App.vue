<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";

const API_BASE = "http://localhost:3001/api/fertilizers";
const items = ref([]);
const allItems = ref([]);
const loading = ref(false);
const editingId = ref("");
const applyAmount = reactive({});
const errorMessage = ref("");
let requestCounter = 0;

const filters = reactive({
  name: "",
  type: "",
  lowStock: false,
});

const sort = reactive({
  by: "",
  order: "asc",
});

const form = reactive({
  name: "",
  type: "复合肥",
  stockKg: 0,
  thresholdKg: 5,
  frequencyDays: 14,
  note: "",
});

const formErrors = reactive({
  name: "",
  stockKg: "",
  thresholdKg: "",
});

const lowStockCount = computed(
  () => allItems.value.filter((item) => item.stockKg <= item.thresholdKg).length
);

function validateForm() {
  let isValid = true;
  formErrors.name = "";
  formErrors.stockKg = "";
  formErrors.thresholdKg = "";

  if (!form.name.trim()) {
    formErrors.name = "肥料名称为必填项";
    isValid = false;
  }

  if (form.stockKg < 0) {
    formErrors.stockKg = "库存不能为负数";
    isValid = false;
  }

  if (form.thresholdKg < 0) {
    formErrors.thresholdKg = "阈值不能为负数";
    isValid = false;
  }

  return isValid;
}

function validateEditForm(item) {
  let isValid = true;
  errorMessage.value = "";

  if (!item.name.trim()) {
    errorMessage.value = "肥料名称为必填项";
    isValid = false;
  }

  if (item.stockKg < 0) {
    errorMessage.value = "库存不能为负数";
    isValid = false;
  }

  if (item.thresholdKg < 0) {
    errorMessage.value = "阈值不能为负数";
    isValid = false;
  }

  return isValid;
}

async function loadItems() {
  const currentRequestId = ++requestCounter;
  loading.value = true;
  errorMessage.value = "";

  try {
    const params = new URLSearchParams();
    if (filters.name.trim()) {
      params.append("name", filters.name.trim());
    }
    if (filters.type) {
      params.append("type", filters.type);
    }
    if (filters.lowStock) {
      params.append("lowStock", "true");
    }
    if (sort.by) {
      params.append("sortBy", sort.by);
      params.append("sortOrder", sort.order);
    }

    const filteredUrl = params.toString() ? `${API_BASE}?${params.toString()}` : API_BASE;
    const [allRes, filteredRes] = await Promise.all([
      fetch(API_BASE),
      fetch(filteredUrl)
    ]);

    if (currentRequestId !== requestCounter) {
      return;
    }

    allItems.value = await allRes.json();
    items.value = await filteredRes.json();
  } catch (error) {
    if (currentRequestId === requestCounter) {
      errorMessage.value = "加载数据失败，请稍后重试";
    }
  } finally {
    if (currentRequestId === requestCounter) {
      loading.value = false;
    }
  }
}

async function addItem() {
  if (!validateForm()) {
    return;
  }

  errorMessage.value = "";
  const response = await fetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });

  if (!response.ok) {
    const error = await response.json();
    if (error.message === "fertilizer name already exists") {
      formErrors.name = "该肥料名称已存在";
    } else {
      errorMessage.value = error.message;
    }
    return;
  }

  Object.assign(form, {
    name: "",
    type: "复合肥",
    stockKg: 0,
    thresholdKg: 5,
    frequencyDays: 14,
    note: "",
  });
  Object.assign(formErrors, {
    name: "",
    stockKg: "",
    thresholdKg: "",
  });
  await loadItems();
}

function startEdit(item) {
  editingId.value = item.id;
  errorMessage.value = "";
}

async function saveEdit(item) {
  if (!validateEditForm(item)) {
    return;
  }

  const response = await fetch(`${API_BASE}/${item.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });

  if (!response.ok) {
    const error = await response.json();
    errorMessage.value = error.message;
    return;
  }

  editingId.value = "";
  errorMessage.value = "";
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

function toggleSort(field) {
  if (sort.by === field) {
    sort.order = sort.order === "asc" ? "desc" : "asc";
  } else {
    sort.by = field;
    sort.order = "asc";
  }
  loadItems();
}

function getSortIndicator(field) {
  if (sort.by !== field) return "";
  return sort.order === "asc" ? " ↑" : " ↓";
}

function resetFilters() {
  filters.name = "";
  filters.type = "";
  filters.lowStock = false;
  sort.by = "";
  sort.order = "asc";
  loadItems();
}

watch([() => filters.name, () => filters.type, () => filters.lowStock], () => {
  loadItems();
}, { deep: true });

onMounted(loadItems);
</script>

<template>
  <main class="container">
    <header class="header">
      <h1>植物肥料管理系统</h1>
      <p>库存预警数量：{{ lowStockCount }}</p>
    </header>

    <div v-if="errorMessage" class="error-message">
      {{ errorMessage }}
    </div>

    <section class="card">
      <h2>新增肥料</h2>
      <div class="form-grid">
        <div class="form-group">
          <input v-model="form.name" placeholder="肥料名称 *" :class="{ 'input-error': formErrors.name }" />
          <span v-if="formErrors.name" class="error-text">{{ formErrors.name }}</span>
        </div>
        <select v-model="form.type">
          <option>复合肥</option>
          <option>氮肥</option>
          <option>磷肥</option>
          <option>钾肥</option>
          <option>有机肥</option>
        </select>
        <div class="form-group">
          <input v-model.number="form.stockKg" type="number" placeholder="库存(kg)" :class="{ 'input-error': formErrors.stockKg }" />
          <span v-if="formErrors.stockKg" class="error-text">{{ formErrors.stockKg }}</span>
        </div>
        <div class="form-group">
          <input v-model.number="form.thresholdKg" type="number" placeholder="预警(kg)" :class="{ 'input-error': formErrors.thresholdKg }" />
          <span v-if="formErrors.thresholdKg" class="error-text">{{ formErrors.thresholdKg }}</span>
        </div>
        <input v-model.number="form.frequencyDays" type="number" placeholder="施肥周期(天)" />
        <input v-model="form.note" placeholder="备注" />
      </div>
      <button @click="addItem">添加</button>
    </section>

    <section class="card">
      <h2>搜索与筛选</h2>
      <div class="filter-grid">
        <input v-model="filters.name" placeholder="按名称搜索..." />
        <select v-model="filters.type">
          <option value="">全部类型</option>
          <option>复合肥</option>
          <option>氮肥</option>
          <option>磷肥</option>
          <option>钾肥</option>
          <option>有机肥</option>
        </select>
        <label class="checkbox-label">
          <input v-model="filters.lowStock" type="checkbox" />
          仅显示低库存
        </label>
        <button @click="resetFilters" class="reset-btn">重置筛选</button>
      </div>
    </section>

    <section class="card">
      <h2>肥料列表</h2>
      <p v-if="loading">加载中...</p>
      <table v-else>
        <thead>
          <tr>
            <th>名称</th>
            <th>类型</th>
            <th class="sortable" @click="toggleSort('stockKg')">
              库存(kg){{ getSortIndicator('stockKg') }}
            </th>
            <th>预警(kg)</th>
            <th>周期(天)</th>
            <th class="sortable" @click="toggleSort('lastAppliedAt')">
              最近施肥{{ getSortIndicator('lastAppliedAt') }}
            </th>
            <th class="sortable" @click="toggleSort('createdAt')">
              创建时间{{ getSortIndicator('createdAt') }}
            </th>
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
            <td>{{ new Date(item.createdAt).toLocaleString() }}</td>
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
