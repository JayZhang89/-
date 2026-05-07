import React, { useMemo, useRef, useState } from 'https://esm.sh/react@18.3.1';
import { StudyJournalModel } from './model.js';

const model = new StudyJournalModel();
const today = new Date().toISOString().slice(0, 10);

function escapeHtml(text = '') {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
    .replaceAll('\n', '<br>');
}

export function App() {
  const [entries, setEntries] = useState(model.getSortedEntries());
  const [status, setStatus] = useState('当前：浏览器本地存储（清空浏览器数据后会丢失）');
  const [form, setForm] = useState({ date: today, topic: 'SSD', duration: '', content: '', next: '' });
  const importRef = useRef(null);

  const stats = useMemo(() => model.getStats(entries), [entries]);

  const refresh = () => setEntries(model.getSortedEntries());

  const onSave = async () => {
    if (!form.date || !form.topic || Number(form.duration) <= 0 || !form.content.trim()) {
      alert('请填写：日期、主题、时长和学习内容。');
      return;
    }
    const nextEntries = [...model.getEntries(), { ...form, duration: Number(form.duration), content: form.content.trim(), next: form.next.trim() }];
    await model.setEntries(nextEntries);
    setForm((f) => ({ ...f, duration: '', content: '', next: '' }));
    refresh();
  };

  const onDelete = async (idx) => {
    const sorted = model.getSortedEntries();
    sorted.splice(idx, 1);
    await model.setEntries(sorted);
    refresh();
  };

  const onClear = async () => {
    if (!confirm('确定清空？')) return;
    await model.setEntries([]);
    refresh();
  };

  const onExport = () => {
    const blob = new Blob([model.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `study-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onImport = async (file) => {
    if (!file) return;
    try {
      await model.importJson(await file.text());
      refresh();
      alert('导入成功');
    } catch {
      alert('导入失败：请使用本应用导出的 JSON 文件');
    }
  };

  const onPickFile = async () => {
    try {
      await model.pickFile();
      setStatus('当前：已连接 JSON 存档文件（自动同步开启）');
    } catch (e) {
      alert(e.message || '连接失败');
    }
  };

  return React.createElement('div', { className: 'wrap' },
    React.createElement('h1', null, '📘 每日学习进度（React）'),
    React.createElement('p', null, '记录每天学了什么，保持长期纪律。'),
    React.createElement('section', { className: 'card' },
      React.createElement('h2', null, '存储方式（重点）'),
      React.createElement('div', { className: 'row' },
        React.createElement('button', { className: 'secondary', onClick: onPickFile }, '选择/创建 JSON 存档文件（推荐）'),
        React.createElement('button', { className: 'secondary', onClick: () => importRef.current?.click() }, '导入 JSON'),
        React.createElement('input', { ref: importRef, type: 'file', accept: 'application/json', hidden: true, onChange: (e) => onImport(e.target.files?.[0]) })
      ),
      React.createElement('p', { className: 'status' }, status)
    ),
    React.createElement('section', { className: 'card' },
      React.createElement('h2', null, '新增记录'),
      React.createElement('div', { className: 'grid' },
        React.createElement('div', null, React.createElement('label', null, '日期'), React.createElement('input', { type: 'date', value: form.date, onChange: (e) => setForm({ ...form, date: e.target.value }) })),
        React.createElement('div', null, React.createElement('label', null, '主题'), React.createElement('select', { value: form.topic, onChange: (e) => setForm({ ...form, topic: e.target.value }) },
          ...['SSD', '系统设计', 'OOD', 'AI Engineer', 'Python', '其他'].map((t) => React.createElement('option', { key: t }, t))
        )),
        React.createElement('div', null, React.createElement('label', null, '学习时长（分钟）'), React.createElement('input', { type: 'number', min: 5, step: 5, value: form.duration, onChange: (e) => setForm({ ...form, duration: e.target.value }) }))
      ),
      React.createElement('label', null, '今天学了什么'),
      React.createElement('textarea', { value: form.content, onChange: (e) => setForm({ ...form, content: e.target.value }) }),
      React.createElement('label', null, '明天计划'),
      React.createElement('textarea', { value: form.next, onChange: (e) => setForm({ ...form, next: e.target.value }) }),
      React.createElement('div', { className: 'row' },
        React.createElement('button', { onClick: onSave }, '保存今天记录'),
        React.createElement('button', { className: 'secondary', onClick: onExport }, '手动导出 JSON 备份'),
        React.createElement('button', { className: 'secondary', onClick: onClear }, '清空全部记录')
      )
    ),
    React.createElement('section', { className: 'card' }, React.createElement('h2', null, '学习统计'), React.createElement('p', null, `累计 ${stats.totalEntries} 条，${stats.days} 天，总计 ${stats.totalMinutes} 分钟，日均 ${stats.avgPerDay} 分钟。`)),
    React.createElement('section', { className: 'card' }, React.createElement('h2', null, '历史记录'),
      entries.length
        ? entries.map((e, idx) => React.createElement('div', { className: 'entry', key: `${e.date}-${idx}` },
            React.createElement('small', null, e.date),
            React.createElement('div', null, React.createElement('span', { className: 'topic' }, e.topic), ` ⏱ ${e.duration} 分钟`),
            React.createElement('div', { dangerouslySetInnerHTML: { __html: `<strong>学习内容：</strong>${escapeHtml(e.content)}` } }),
            React.createElement('div', { dangerouslySetInnerHTML: { __html: `<strong>明天计划：</strong>${escapeHtml(e.next)}` } }),
            React.createElement('div', { style: { marginTop: '8px' } }, React.createElement('button', { className: 'secondary', onClick: () => onDelete(idx) }, '删除'))
          ))
        : React.createElement('p', { className: 'empty' }, '还没有记录，今天开始第一条吧！')
    )
  );
}
