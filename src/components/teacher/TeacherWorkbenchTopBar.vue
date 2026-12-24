<template>
  <div class="wb-back-bar">
    <router-link class="wb-back" to="/teacher">← 返回工作台</router-link>
  </div>
</template>

<style scoped>
.wb-back-bar {
  margin: 0 0 14px;
}

.wb-back {
  display: inline-flex;
  align-items: center;
  font-size: 14px;
  font-weight: 700;
  color: var(--brand);
  text-decoration: none;
}

.wb-back:hover {
  text-decoration: underline;
}
</style>
