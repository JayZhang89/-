import React, { useEffect, useMemo, useRef, useState } from 'https://esm.sh/react@18.3.1';
import { StudyJournalModel } from './model.js';

const model = new StudyJournalModel();
const today = new Date().toISOString().slice(0, 10);

function addDays(dateText, days) {
  const date = new Date(`${dateText}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function groupEntriesByDate(entries) {
  return entries.reduce((groups, entry, idx) => {
    let group = groups.find((item) => item.date === entry.date);
    if (!group) {
      group = { date: entry.date, totalMinutes: 0, entries: [], plans: [] };
      groups.push(group);
    }
    if (entry.type === 'plan') {
      group.plans.push({ ...entry, sortedIndex: idx });
      return groups;
    }
    group.totalMinutes += Number(entry.duration || 0);
    group.entries.push({ ...entry, sortedIndex: idx });
    if (entry.next?.trim()) {
      group.plans.push({ date: entry.date, content: entry.next.trim(), sortedIndex: idx, legacy: true });
    }
    return groups;
  }, []);
}

export function App() {
  const [entries, setEntries] = useState(model.getSortedEntries());
  const [status, setStatus] = useState('当前：浏览器本地存储（清空浏览器数据后会丢失）');
  const [form, setForm] = useState({ date: today, topic: 'SSD', customTopic: '', duration: '', next: '' });
  const [studyItem, setStudyItem] = useState('');
  const [studyItems, setStudyItems] = useState([]);
  const importRef = useRef(null);

  const stats = useMemo(() => model.getStats(entries), [entries]);
  const groupedEntries = useMemo(() => groupEntriesByDate(entries), [entries]);

  const refresh = () => setEntries(model.getSortedEntries());

  useEffect(() => {
    let active = true;
    model.restoreFileHandle()
      .then((result) => {
        if (!active) return;
        setStatus(result.message);
        refresh();
      })
      .catch(() => {
        if (active) setStatus(model.getStorageLabel());
      });
    return () => {
      active = false;
    };
  }, []);

  const onAddStudyItem = () => {
    const topic = form.topic === '其他' ? form.customTopic.trim() : form.topic;
    const duration = Number(form.duration);
    const text = studyItem.trim();
    if (!topic || duration <= 0 || !text) {
      alert('请先填写：主题、学习时长和学习内容。');
      return;
    }
    setStudyItems((items) => [...items, { topic, duration, content: text }]);
    setStudyItem('');
    setForm((f) => ({ ...f, duration: '', customTopic: f.topic === '其他' ? '' : f.customTopic }));
  };

  const onStudyItemKeyDown = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    onAddStudyItem();
  };

  const onRemoveStudyItem = (idx) => {
    setStudyItems((items) => items.filter((_, itemIdx) => itemIdx !== idx));
  };

  const onSave = async () => {
    if (!form.date || studyItems.length === 0) {
      alert('请先填写日期，并至少添加一条学习记录。');
      return;
    }
    const nextEntries = [
      ...model.getEntries(),
      ...studyItems.map((item) => ({ date: form.date, ...item }))
    ];
    await model.setEntries(nextEntries);
    setForm((f) => ({ ...f, customTopic: '', duration: '' }));
    setStudyItems([]);
    setStudyItem('');
    refresh();
  };

  const onSaveTomorrowPlan = async () => {
    const content = form.next.trim();
    if (!form.date || !content) {
      alert('请先填写日期和明天计划。');
      return;
    }
    const planDate = addDays(form.date, 1);
    const nextEntries = [...model.getEntries(), { type: 'plan', date: planDate, content }];
    await model.setEntries(nextEntries);
    setForm((f) => ({ ...f, next: '' }));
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
      setStatus('当前：已导入 JSON 到浏览器本地存储（此方式无法记住文件路径）');
    } catch {
      alert('导入失败：请使用本应用导出的 JSON 文件');
    }
  };

  const onImportJson = async () => {
    try {
      const label = await model.importFromPicker();
      refresh();
      setStatus(`${label}（已作为以后自动同步的存储文件）`);
    } catch (e) {
      if (window.showOpenFilePicker) {
        alert(e.message || '导入失败');
        return;
      }
      importRef.current?.click();
    }
  };

  const onPickFile = async () => {
    try {
      const label = await model.pickFile();
      setStatus(`${label}（自动同步开启）`);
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
        React.createElement('button', { className: 'secondary', onClick: onImportJson }, '导入 JSON'),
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
      form.topic === '其他'
        ? React.createElement('div', { className: 'custom-topic' },
            React.createElement('label', null, '自定义主题'),
            React.createElement('input', {
              value: form.customTopic,
              placeholder: '例如：DataCamp / Neetcode / AWS',
              onChange: (e) => setForm({ ...form, customTopic: e.target.value })
            })
          )
        : null,
      React.createElement('label', null, '今天学了什么'),
      React.createElement('div', { className: 'add-line' },
        React.createElement('input', {
          value: studyItem,
          placeholder: '例如：Neetcode -- design pattern',
          onChange: (e) => setStudyItem(e.target.value),
          onKeyDown: onStudyItemKeyDown
        }),
        React.createElement('button', { type: 'button', onClick: onAddStudyItem }, '添加一条')
      ),
      studyItems.length
        ? React.createElement('ul', { className: 'study-list' },
            studyItems.map((item, idx) => React.createElement('li', { key: `${item.topic}-${item.content}-${idx}` },
              React.createElement('div', null,
                React.createElement('div', { className: 'study-meta' },
                  React.createElement('span', { className: 'topic' }, item.topic),
                  React.createElement('span', null, `${item.duration} 分钟`)
                ),
                React.createElement('div', { className: 'study-content' }, item.content)
              ),
              React.createElement('button', { className: 'icon-button', type: 'button', onClick: () => onRemoveStudyItem(idx), 'aria-label': '删除这一条' }, '×')
            ))
          )
        : React.createElement('p', { className: 'empty compact' }, '还没有添加学习内容。输入一条后按 Enter 或点“添加一条”。'),
      React.createElement('label', null, '明天计划'),
      React.createElement('textarea', { value: form.next, onChange: (e) => setForm({ ...form, next: e.target.value }) }),
      React.createElement('div', { className: 'row' },
        React.createElement('button', { onClick: onSave }, '保存今天记录'),
        React.createElement('button', { className: 'secondary', onClick: onSaveTomorrowPlan }, '设定明天计划'),
        React.createElement('button', { className: 'secondary', onClick: onExport }, '手动导出 JSON 备份'),
        React.createElement('button', { className: 'secondary', onClick: onClear }, '清空全部记录')
      )
    ),
    React.createElement('section', { className: 'card' }, React.createElement('h2', null, '学习统计'), React.createElement('p', null, `累计 ${stats.totalEntries} 条，${stats.days} 天，总计 ${stats.totalMinutes} 分钟，日均 ${stats.avgPerDay} 分钟。`)),
    React.createElement('section', { className: 'card' }, React.createElement('h2', null, '历史记录'),
      groupedEntries.length
        ? groupedEntries.map((group) => React.createElement('div', { className: 'day-entry', key: group.date },
            React.createElement('div', { className: 'day-header' },
              React.createElement('h3', null, group.date),
              React.createElement('span', null, `${group.entries.length} 条 · ${group.totalMinutes} 分钟`)
            ),
            React.createElement('div', { className: 'day-items' },
              group.entries.map((e) => React.createElement('div', { className: 'history-item', key: `${e.date}-${e.sortedIndex}` },
                React.createElement('div', { className: 'study-meta' },
                  React.createElement('span', { className: 'topic' }, e.topic),
                  React.createElement('span', null, `${e.duration} 分钟`)
                ),
                React.createElement('div', { className: 'history-content' }, e.content),
                React.createElement('button', { className: 'secondary small-button', onClick: () => onDelete(e.sortedIndex) }, '删除')
              ))
            ),
            group.plans.length
              ? React.createElement('div', { className: 'day-plans' },
                  React.createElement('strong', null, '计划：'),
                  group.plans.map((plan, idx) => React.createElement('div', { className: 'plan-item', key: `${group.date}-plan-${idx}` },
                    React.createElement('div', { className: 'history-content' }, plan.content),
                    plan.legacy
                      ? null
                      : React.createElement('button', { className: 'secondary small-button', onClick: () => onDelete(plan.sortedIndex) }, '删除')
                  ))
                )
              : null
          ))
        : React.createElement('p', { className: 'empty' }, '还没有记录，今天开始第一条吧！')
    )
  );
}
