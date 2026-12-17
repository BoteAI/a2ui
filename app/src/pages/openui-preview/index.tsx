import React, { useEffect, useRef, useState } from 'react';
import { OpenuiSurface } from '@boteai/openui-render';
import { OPENUI_PREVIEW_SECTIONS } from './programs';
import styles from './index.less';

type LogItem = {
  id: number;
  section: string;
  content: string;
};

function sectionDomId(id: string) {
  return `openui-${id}`;
}

export default function OpenuiPreviewPage() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const logId = useRef(0);
  const [active, setActive] = useState(OPENUI_PREVIEW_SECTIONS[0].id);
  const [logs, setLogs] = useState<LogItem[]>([]);

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) {
      return undefined;
    }
    const nodes = OPENUI_PREVIEW_SECTIONS
      .map((section) => document.getElementById(sectionDomId(section.id)))
      .filter((node): node is HTMLElement => Boolean(node));
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) {
        return;
      }
      const next = visible.target.id.replace(/^openui-/, '');
      setActive(next);
    }, { root, threshold: [0.2, 0.45, 0.7] });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(sectionDomId(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pushLog = (section: string, content: string) => {
    logId.current += 1;
    const item = { id: logId.current, section, content };
    setLogs((prev) => [item, ...prev].slice(0, 8));
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.headerTitle}>OpenUI 组件</h1>
        <span className={styles.headerUnderline} />
      </header>
      <div className={styles.body}>
        <nav className={styles.sidebar} aria-label="组件分组">
          {OPENUI_PREVIEW_SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={`${styles.navButton}${active === section.id ? ` ${styles.active}` : ''}`}
              aria-current={active === section.id ? 'true' : undefined}
              onClick={() => jump(section.id)}
            >
              {section.title}
            </button>
          ))}
        </nav>
        <div className={styles.main}>
          <div className={styles.scroller} ref={scrollerRef}>
            {OPENUI_PREVIEW_SECTIONS.map((section) => (
              <section key={section.id} id={sectionDomId(section.id)} className={styles.section}>
                <div className={styles.sectionHead}>
                  <h2 className={styles.sectionTitle}>{section.title}</h2>
                  <p className={styles.summary}>{section.summary}</p>
                  <div className={styles.chips}>
                    {section.components.map((name) => (
                      <span key={name} className={styles.chip}>{name}</span>
                    ))}
                  </div>
                </div>
                <div className={styles.surface}>
                  <OpenuiSurface
                    program={section.program}
                    isStreaming={false}
                    onAction={(action) => pushLog(section.title, action.content)}
                  />
                </div>
              </section>
            ))}
          </div>
          <aside className={styles.log} aria-live="polite">
            <p className={styles.logTitle}>动作回传</p>
            {logs.length ? (
              <ul className={styles.logList}>
                {logs.map((item) => (
                  <li key={item.id} className={styles.logItem}>
                    <span className={styles.logSection}>{item.section}</span>
                    {item.content}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.logEmpty}>点击按钮或提交表单后，回传内容出现在这里。</p>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
