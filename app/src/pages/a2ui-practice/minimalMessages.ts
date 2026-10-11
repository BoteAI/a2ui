import type { A2UIMessage } from '@boteai/a2ui-render';

/** 与 @boteai/a2ui-render litCompat09 中 basicCatalog.id 对齐 */
const V09_BASIC_CATALOG_ID = 'https://a2ui.org/specification/v0_9/basic_catalog.json';

/** 最小可渲染示例：Surface + Column + Text */
export const MINIMAL_PRACTICE_MESSAGES: A2UIMessage[] = [
  {
    version: 'v0.9',
    createSurface: {
      surfaceId: 'practice-minimal',
      catalogId: V09_BASIC_CATALOG_ID,
      sendDataModel: true,
    },
  },
  {
    version: 'v0.9',
    updateComponents: {
      surfaceId: 'practice-minimal',
      components: [
        {
          id: 'root',
          component: 'Column',
          children: ['title', 'body'],
          align: 'stretch',
        },
        {
          id: 'title',
          component: 'Text',
          text: 'Hello A2UI',
          variant: 'h3',
        },
        {
          id: 'body',
          component: 'Text',
          text: '在左侧编辑 Messages JSON，右侧会实时预览。',
        },
      ],
    },
  },
] as A2UIMessage[];
