import React, { useCallback } from 'react';
import Editor, { loader, type OnMount, type OnValidate } from '@monaco-editor/react';

/** 固定 CDN 版本，避免随默认最新包变更；不打包 monaco 本体以兼容 Webpack 4 */
loader.config({
  paths: {
    vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs',
  },
});

export type JsonMonacoEditorProps = {
  value: string;
  onChange: (value: string) => void;
  /** Monaco JSON 语法诊断（红线）；与业务层「须为数组」校验互补 */
  onValidate?: OnValidate;
  onSave?: (value: string) => void;
  className?: string;
  height?: string | number;
};

const EDITOR_OPTIONS = {
  minimap: { enabled: false },
  fontSize: 13,
  lineHeight: 20,
  tabSize: 2,
  automaticLayout: true,
  scrollBeyondLastLine: false,
  wordWrap: 'on' as const,
  formatOnPaste: true,
  formatOnType: true,
  bracketPairColorization: { enabled: true },
  renderValidationDecorations: 'on' as const,
  scrollbar: {
    verticalScrollbarSize: 8,
    horizontalScrollbarSize: 8,
  },
};

const JsonMonacoEditor: React.FC<JsonMonacoEditorProps> = ({
  value,
  onChange,
  onValidate,
  onSave,
  className,
  height = '100%',
}) => {
  const handleMount = useCallback<OnMount>((editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      onSave?.(editor.getValue());
    });
  }, [onSave]);

  return (
    <div className={className}>
      <Editor
        height={height}
        defaultLanguage="json"
        language="json"
        theme="vs"
        value={value}
        options={EDITOR_OPTIONS}
        onMount={handleMount}
        onValidate={onValidate}
        onChange={(next) => onChange(next ?? '')}
        loading={<div style={{ padding: 12, color: '#9092a3', fontSize: 12 }}>加载 JSON 编辑器…</div>}
      />
    </div>
  );
};

export default JsonMonacoEditor;
