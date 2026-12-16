// AI 排序：Claude API（瀏覽器直連，API Key 只存在這台裝置）
// 沒有設定 API Key 時，改用本地的「艾森豪矩陣」規則排序。
import { getSettings } from './store.js?v=10';
import { today, diffDays } from './utils.js?v=10';

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.6.0/+esm';
export const DEFAULT_MODEL = 'claude-opus-5-5';

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items', 'summary'],
  properties: {
    summary: { type: 'string', description: '一句話建議今天的工作重點（繁體中文，30 字內）' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'quadrant', 'reason'],
        properties: {
          id: { type: 'string' },
          quadrant: { type: 'integer', enum: [1, 2, 3, 4], description: '1=重要且緊急 2=重要不緊急 3=緊急不重要 4=不重要不緊急' },
          reason: { type: 'string', description: '排序理由，繁體中文 20 字內' },
        },
      },
    },
  },
};

export const hasApiKey = () => !!getSettings().anthropicKey;

export async function aiSort(openTodos) {
  const { anthropicKey, aiModel } = getSettings();
  if (!anthropicKey) return localSort(openTodos);

  const { default: Anthropic } = await import(SDK_URL);
  const client = new Anthropic({ apiKey: anthropicKey, dangerouslyAllowBrowser: true });

  const list = openTodos.map(t => ({
    id: t.id, title: t.title, notes: t.notes || undefined,
    due: t.due || undefined,
    user_priority: t.priority ? ['', '高', '中', '低'][t.priority] : undefined,
  }));

  const params = {
    model: aiModel || DEFAULT_MODEL,
    max_tokens: 16000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: '你是個人生產力教練，用艾森豪矩陣（重要性 × 急迫性）幫使用者排序待辦事項。' +
      '急迫性主要看截止日與今天的距離；重要性看對長期目標、健康、工作成果與他人的影響。' +
      '使用者自訂的優先級是重要參考。回傳所有待辦，依建議執行順序由先到後排列。',
    messages: [{
      role: 'user',
      content: `今天是 ${today()}。以下是我未完成的待辦（JSON）：\n${JSON.stringify(list)}`,
    }],
  };

  let msg;
  try {
    // 預設開啟伺服器端 fallback：若被安全分類器拒絕，會自動改用其他模型完成
    msg = await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('Claude API Key 無效，請到設定檢查');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Claude API 請求太頻繁，稍後再試');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('無法連線到 Claude API');
    throw new Error(`AI 排序失敗：${e.message}`);
  }
  if (msg.stop_reason === 'refusal') throw new Error('AI 無法處理這次請求，已保留原順序');
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  const out = JSON.parse(text);

  // 確保每個待辦都有結果（模型漏掉的放最後，用本地規則補）
  const seen = new Set(out.items.map(x => x.id));
  const missing = localSort(openTodos.filter(t => !seen.has(t.id))).items;
  return {
    source: 'ai',
    summary: out.summary,
    items: [...out.items.filter(x => openTodos.some(t => t.id === x.id)), ...missing],
  };
}

// ---------- 本地規則 ----------
export function localSort(openTodos) {
  const t0 = today();
  const scored = openTodos.map(t => {
    const days = t.due ? diffDays(t0, t.due) : null;
    const urgent = days !== null && days <= 2;
    const important = t.priority === 1 || (t.priority !== 3 && days !== null && days <= 0);
    const quadrant = important && urgent ? 1 : important ? 2 : urgent ? 3 : 4;
    const reason = days === null ? (important ? '高優先級' : '無截止日')
      : days < 0 ? `已逾期 ${-days} 天` : days === 0 ? '今天到期' : `${days} 天後到期`;
    const score = quadrant * 1000 + (days ?? 500) * 10 + (t.priority || 2);
    return { id: t.id, quadrant, reason, score };
  }).sort((a, b) => a.score - b.score);
  return { source: 'local', summary: '依截止日與優先級排序（設定 Claude API Key 可啟用 AI 判斷）', items: scored };
}
