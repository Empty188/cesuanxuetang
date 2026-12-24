/** RaceSimulator3D UI copy (ASCII-safe Unicode escapes — survives encoding corruption) */

export const Z = {
  tianji: '\u7530\u5fcc',
  qi: '\u9f50\u738b',
  tianjiHorse: '\u7530\u5fcc\u6218\u9a6c',
  qiHorse: '\u9f50\u738b\u6218\u9a6c',
  tianjiSub: '\u5df1\u65b9\u6218\u9a6c\u6218\u529b',
  qiSub: '\u5bf9\u624b\u6218\u9a6c\u6218\u529b',
  dispatchRoom: '\u6d3e\u5175\u5ba4',
  dispatchTitle: '\u6d3e\u5175\u5ba4 \u00b7 \u6392\u5175\u5e03\u9635',
  trackTitle: '\u53e4\u4ee3\u8d5b\u9a6c\u573a \u00b7 \u9a70\u9053\u5bf9\u6218',
  dispatchLead:
    '\u5728 3D \u9a6c\u573a\u4e2d\u62d6\u52a8\u6218\u9a6c\uff0c\u8c03\u6574\u7b2c 1\uff5en \u573a\u51fa\u6218\u987a\u5e8f\uff1b\u70b9\u51fb\u300c\u51fa\u6218\u300d\u8fdb\u5165\u9a70\u9053\u3002',
  trackLead:
    '\u8fdb\u5165\u65f6\u4e3a\u4fef\u89c6\uff1b\u53ef\u9f20\u6807\u62d6\u62fd\u65cb\u8f6c\u3001\u6eda\u8f6e\u7f29\u653e\u3001\u53f3\u952e\u5e73\u79fb\u73af\u89c6\u3002\u70b9\u300c\u6062\u590d\u4fef\u89c6\u300d\u56de\u5230\u9ed8\u8ba4\u9ad8\u5ea6\u3002',
  placeholder:
    '\u8fdb\u5165\u4e09\u7ef4\u865a\u62df\u4eff\u771f\u540e\uff0c\u5c06\u5728\u6b64\u663e\u793a\u6d3e\u5175\u5ba4\u6216\u53e4\u4ee3\u8d5b\u9a6c\u573a\u3002',
  panorama: '\u5168\u666f',
  trackCam: '\u6062\u590d\u4fef\u89c6',
  decisionCam: '\u51b3\u7b56\u5bf9\u6bd4',
  strategy: '\u7b56\u7565',
  horses: '\u9a6c\u5339',
  roundHud: '\u7b2c',
  roundHudSuffix: '\u573a',
  battlePower: '\u672c\u573a\u6218\u529b',
  pickStrategy: '\u6392\u5175\u7b56\u7565',
  selected: '\u9009\u4e2d',
  animating: '\u8d5b\u9a6c\u52a8\u753b\u4e2d\u2026',
  pending: '\u5f85\u5f00\u6218',
  draw: '\u5e73\u5c40',
  draw0: '\u5e73\u5c40 0',
  tie: '\u6301\u5e73',
  tianjiWin: '\u7530\u5fcc\u80dc',
  qiWin: '\u9f50\u738b\u80dc',
  tianjiUp: '\u7530\u5fcc\u2191',
  qiUp: '\u9f50\u738b\u2191',
  greedy: '\u8d2a\u5fc3\u7b97\u6cd5',
  startLine: '\u8d77\u70b9',
  startSub: '\u8f6c\u5411\u6807',
  finishLine: '\u7ec8\u70b9',
  finishSub: '\u8f6c\u5411\u6807',
  compareTitle: '\u5404\u573a\u6218\u529b\u5bf9\u6bd4',
  emDash: '\u2014',
  horseUnit: '\u5339',
  totalRoundsMid: '\u00b7 \u5171',
  vsMid: '\u00b7',
}

const ROUND_NAMES = [
  '\u7b2c\u4e00\u8f6e',
  '\u7b2c\u4e8c\u8f6e',
  '\u7b2c\u4e09\u8f6e',
  '\u7b2c\u56db\u8f6e',
  '\u7b2c\u4e94\u8f6e',
]

export function roundName(index) {
  return ROUND_NAMES[index] ?? `\u7b2c${index + 1}\u8f6e`
}

export function roundField(index) {
  return `\u7b2c${index + 1}\u573a`
}

export function compareRoundLabel(round) {
  return `\u7b2c${round}\u573a`
}

export function decisionTitle(displayRound) {
  const r = displayRound || Z.emDash
  return `${Z.compareTitle} \u00b7 \u7b2c ${r} \u573a`
}

export function resultDeltaText(d) {
  if (d == null) return Z.pending
  if (d > 0) return `${Z.tianjiWin} +${d}`
  if (d < 0) return `${Z.qiWin} ${d}`
  return Z.draw0
}

export function powerCompareTag(t, q) {
  if (t === q) return Z.tie
  return t > q ? Z.tianjiUp : Z.qiUp
}

export function outcomeLabel(delta) {
  if (delta > 0) return Z.tianjiWin
  if (delta < 0) return Z.qiWin
  return Z.draw
}

export function cmpLineTag(i, tag) {
  return `${roundField(i)} ${Z.vsMid} ${tag}`
}

export function horseSideLabel(side) {
  return side === 'tianji' ? Z.tianjiHorse : Z.qiHorse
}

export function horsesCountLine(count, total) {
  return `${count} ${Z.horseUnit} ${Z.totalRoundsMid} ${total} ${Z.roundHudSuffix}`
}

export function powerLine(t, q) {
  return `${Z.tianji} ${t} ${Z.vsMid} ${Z.qi} ${q}`
}
