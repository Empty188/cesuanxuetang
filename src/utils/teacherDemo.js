/** 演示用：由编号字符串稳定生成「人数」 */
export function demoHeadcountFromCode(code) {
  const s = String(code ?? '').trim()
  if (!s) return 0
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0
  return 8 + (h % 42)
}
