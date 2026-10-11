import React, { useMemo, useState } from 'react';
import { Select } from 'antd';
import type { A2UIMessage } from '@boteai/a2ui-render';
import PlaygroundEditor from '../a2ui-playgroup/shared/PlaygroundEditor';
import { V9_GALLERY_ITEMS } from '../a2ui-playgroup/v9/gallery';
import { a2uiV9CustomComponents } from '../a2ui-playgroup/v9/remoteRegistry';
import { MINIMAL_PRACTICE_MESSAGES } from './minimalMessages';
import styles from './index.less';

export const A2UI_PRACTICE_PATH = '/a2ui-practice';

const TEMPLATE_BLANK = 'blank';
const TEMPLATE_MINIMAL = 'minimal';
const GALLERY_PREFIX = 'gallery:';

type TemplateKey = typeof TEMPLATE_BLANK | typeof TEMPLATE_MINIMAL | `gallery:${string}`;

function resolveMessages(template: TemplateKey): { label: string; messages: A2UIMessage[] } {
  if (template === TEMPLATE_BLANK) {
    return { label: '空白', messages: [] };
  }
  if (template === TEMPLATE_MINIMAL) {
    return { label: '最小示例', messages: MINIMAL_PRACTICE_MESSAGES };
  }
  const galleryId = template.slice(GALLERY_PREFIX.length);
  const item = V9_GALLERY_ITEMS.find((g) => g.id === galleryId);
  if (item) {
    return { label: item.label, messages: item.messages };
  }
  return { label: '最小示例', messages: MINIMAL_PRACTICE_MESSAGES };
}

const A2UIPracticePage: React.FC = () => {
  const [template, setTemplate] = useState<TemplateKey>(TEMPLATE_MINIMAL);

  const { label, messages } = useMemo(() => resolveMessages(template), [template]);

  const galleryOptions = useMemo(
    () =>
      V9_GALLERY_ITEMS.map((item) => ({
        label: item.label,
        value: `${GALLERY_PREFIX}${item.id}` as TemplateKey,
      })),
    [],
  );

  return (
    <div className={styles.practicePage}>
      <header className={styles.practiceHeader}>
        <div className={styles.practiceHeaderLeft}>
          <span className={styles.practiceLogoMark}>A2</span>
          <div>
            <div className={styles.practiceTitle}>A2UI 练习页</div>
            <div className={styles.practiceSub}>协议 v0.9 · 主题 conversation</div>
          </div>
        </div>
        <div className={styles.practiceHeaderCenter}>
          <span className={styles.templateLabel}>示例模板</span>
          <Select
            className={styles.templateSelect}
            value={template}
            onChange={(value) => setTemplate(value as TemplateKey)}
            optionFilterProp="label"
            showSearch
            options={[
              {
                label: '基础',
                options: [
                  { label: '空白 []', value: TEMPLATE_BLANK },
                  { label: '最小示例', value: TEMPLATE_MINIMAL },
                ],
              },
              {
                label: 'Gallery 示例',
                options: galleryOptions,
              },
            ]}
          />
        </div>
        <div className={styles.practiceHeaderRight}>
          <a className={styles.galleryLink} href="#/a2ui-playgroup/v9">
            返回 Gallery
          </a>
        </div>
      </header>

      <div className={styles.practiceEditor}>
        <PlaygroundEditor
          key={template}
          className={styles.practiceEditorBody}
          protocolVersion="0.9"
          demoLabel={label}
          demoId={template}
          initialMessages={messages}
          themePreset="conversation"
          customComponents={a2uiV9CustomComponents}
          injectAntdStylesInShadow
        />
      </div>
    </div>
  );
};

export default A2UIPracticePage;
