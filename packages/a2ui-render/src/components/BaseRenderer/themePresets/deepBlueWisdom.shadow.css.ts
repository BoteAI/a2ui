/**
 * 深蓝智慧 — 对齐 beijing-travel-deep-blue-wisdom.pen 与 theme_3 蓝紫渐变。
 * 语义色见 A2UI_THEME_PRESET_DEFINITIONS.deepBlueWisdom.styleVars。
 */
export const DEEP_BLUE_WISDOM_THEME_SHADOW_CSS = `
:host(a2ui-card) {
  --a2ui-color-on-background: #1a1b22;
  --a2ui-color-on-surface: #1a1b22;
  --a2ui-text-caption-color: #414352;
  --a2ui-color-on-secondary: #414352;
  --a2ui-text-heading-color: #1a3d6e;
  border: 2px solid rgba(50, 172, 255, 0.28);
  background: #ffffff;
  margin: 0;
  max-width: 520px;
  color: #1a1b22;
}

/* 深蓝底上的 Column 将标题/正文桥接为浅色；Card 内 on-background 已为深色 */
:host(a2ui-basic-column) {
  --a2ui-color-on-surface: var(--a2ui-color-on-background, #e8eef7);
  --a2ui-text-heading-color: var(--a2ui-color-on-background, #e8eef7);
  gap: var(--a2ui-row-gap, 16px);
}

:host(a2ui-basic-text) {
  color: #1a1b22;
}

:host(a2ui-basic-text) h1 {
  font-size: var(--a2ui-font-size-2xl, 24px);
  font-weight: 700;
  line-height: 1.25;
  color: #1a3d6e;
}

:host(a2ui-basic-text) h2,
:host(a2ui-basic-text) h3,
:host(a2ui-basic-text) h4,
:host(a2ui-basic-text) h5 {
  font-weight: 600;
}

:host(a2ui-basic-text) p {
  color: var(--a2ui-color-on-surface, #2a2b33);
  font-size: 13px;
  line-height: 1.5;
}

:host(a2ui-basic-text) .a2ui-caption,
:host(a2ui-basic-text) .a2ui-caption > *,
:host(a2ui-basic-text) .a2ui-caption ::slotted(*) {
  color: var(--a2ui-color-on-surface, #2a2b33);
}

:host(a2ui-basic-row) > a2ui-basic-text .a2ui-caption {
  display: inline-block;
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(50, 172, 255, 0.45);
  background: rgba(50, 172, 255, 0.1);
  color: #1565a8;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

:host(a2ui-basic-column) > a2ui-basic-row:last-child > a2ui-basic-text .a2ui-caption {
  display: block;
  padding: 0;
  margin-top: 10px;
  border: none;
  background: transparent;
  color: var(--a2ui-color-on-surface, #2a2b33);
  font-size: 11px;
  font-weight: 400;
  letter-spacing: normal;
  text-align: center;
}

:host(a2ui-basic-textfield) > label,
:host(a2ui-datetimeinput) > label,
:host(a2ui-choicepicker) > label {
  color: var(--a2ui-color-on-input, #414352);
  font-size: var(--a2ui-label-font-size, 11px);
  font-weight: 600;
}

:host(a2ui-basic-textfield) .a2ui-textfield,
:host(a2ui-datetimeinput) input,
:host(a2ui-datetimeinput) select {
  width: 100%;
  box-sizing: border-box;
  -webkit-appearance: none;
  appearance: none;
  border: 1px solid rgba(50, 172, 255, 0.45);
  min-height: 44px;
  background-color: #ffffff;
  color: #2a2b33;
}

a2ui-preset-select .ant-select:not(.ant-select-customize-input) .ant-select-selector {
  display: flex !important;
  align-items: center !important;
  box-sizing: border-box !important;
  min-height: 44px !important;
  height: 44px !important;
  padding: 12px 14px !important;
  border: 1px solid rgba(50, 172, 255, 0.45) !important;
  border-radius: 12px !important;
  background-color: #ffffff !important;
  box-shadow: none !important;
}

a2ui-preset-select .ant-select-single .ant-select-selector .ant-select-selection-item,
a2ui-preset-select .ant-select-single .ant-select-selector .ant-select-selection-placeholder {
  line-height: 1.4 !important;
  height: auto !important;
  display: flex !important;
  align-items: center !important;
}

a2ui-preset-select .ant-select-arrow {
  top: 50% !important;
  margin-top: 0 !important;
  transform: translateY(-50%);
}

:host(a2ui-basic-textfield) .a2ui-textfield:focus,
:host(a2ui-datetimeinput) input:focus,
:host(a2ui-datetimeinput) select:focus {
  outline: none;
  border: 1px solid var(--a2ui-color-primary, #32acff);
  box-shadow: 0 0 0 2px rgba(50, 172, 255, 0.22);
}

:host(a2ui-basic-row) > a2ui-basic-textfield,
:host(a2ui-basic-row) > a2ui-datetimeinput,
:host(a2ui-basic-row) > a2ui-choicepicker,
:host(a2ui-basic-row) > a2ui-preset-select {
  flex: 1 1 0;
  min-width: 0;
  width: 100%;
  align-self: stretch;
}

:host(a2ui-basic-column) > a2ui-choicepicker,
:host(a2ui-basic-column) > a2ui-basic-row {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

:host(a2ui-choicepicker) {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  align-self: stretch;
}

:host(a2ui-choicepicker) .options {
  width: 100%;
  box-sizing: border-box;
}

:host(a2ui-choicepicker) .options.chips,
:host(a2ui-choicepicker) .chips {
  display: grid !important;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  flex-direction: unset !important;
  gap: var(--a2ui-choicepicker-gap, 8px);
}

:host(a2ui-choicepicker) .chip {
  width: 100%;
  box-sizing: border-box;
  justify-content: center;
  padding: var(--a2ui-choicepicker-chip-padding, 10px 12px);
  border-radius: var(--a2ui-choicepicker-chip-border-radius, 12px);
  border: 1px solid rgba(100, 103, 122, 0.35);
  background: #eef4fc;
  color: var(--a2ui-color-on-secondary, #414352);
  font-size: var(--a2ui-font-size-s, 12px);
  font-weight: 500;
}

:host(a2ui-choicepicker) .chip.selected {
  background: linear-gradient(
    120deg,
    rgba(50, 172, 255, 0.18) 0%,
    rgba(172, 140, 255, 0.22) 100%
  );
  border-color: var(--a2ui-color-primary, #32acff);
  color: #1a1b22;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(50, 172, 255, 0.12);
}

:host(a2ui-basic-column) a2ui-basic-row:nth-last-child(2) a2ui-choicepicker .chip {
  border-radius: 999px;
  background: #ffffff;
  border-color: rgba(50, 172, 255, 0.2);
}

:host(a2ui-basic-column) a2ui-basic-row:nth-last-child(2) a2ui-choicepicker .chip.selected {
  background: rgba(50, 172, 255, 0.12);
  border-color: var(--a2ui-color-primary, #32acff);
}

:host(a2ui-choicepicker) .options:not(.chips) label {
  display: flex;
  align-items: center;
  gap: var(--a2ui-checkbox-gap, 10px);
  color: var(--a2ui-color-on-surface, #e8eef7);
  font-size: 13px;
  line-height: 1.4;
}

:host(a2ui-choicepicker) .options input[type='radio'],
:host(a2ui-choicepicker) .options input[type='checkbox'] {
  flex-shrink: 0;
  accent-color: var(--a2ui-color-primary, #32acff);
}

:host(a2ui-basic-button) {
  display: block;
  width: 100%;
  max-width: 100%;
  margin: 0;
  box-sizing: border-box;
}

:host(a2ui-basic-column) > a2ui-basic-button {
  display: block;
  width: 100%;
  align-self: stretch;
}

:host(a2ui-basic-button) .a2ui-button {
  display: flex;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}

:host(a2ui-basic-button) .a2ui-button:not(.a2ui-button-primary):not(.a2ui-button-borderless) {
  background: var(--a2ui-button-background, #ffffff);
  border: 1px solid rgba(50, 172, 255, 0.22);
  color: var(--a2ui-color-on-input, #414352);
  --_a2ui-text-color: var(--a2ui-color-on-input, #414352);
}

:host(a2ui-basic-button) .a2ui-button.a2ui-button-borderless {
  background: transparent;
  border-color: transparent;
  color: var(--a2ui-color-primary, #32acff);
  --_a2ui-text-color: var(--a2ui-color-primary, #32acff);
}

:host(a2ui-basic-button) .a2ui-button.a2ui-button-primary,
.a2ui-button.a2ui-button-primary {
  width: 100%;
  box-sizing: border-box;
  background: linear-gradient(
    120deg,
    #32acff 0%,
    rgba(69, 122, 255, 0.8) 47%,
    #d98eff 100%
  );
  border: none;
  color: var(--a2ui-color-on-primary, #ffffff);
  --_a2ui-text-color: var(--a2ui-color-on-primary, #ffffff);
  font-weight: 700;
  min-height: 50px;
  box-shadow: 0 4px 20px rgba(50, 172, 255, 0.35);
  transition: box-shadow 0.2s ease, transform 0.15s ease;
}

:host(a2ui-basic-button) .a2ui-button.a2ui-button-primary:hover,
.a2ui-button.a2ui-button-primary:hover {
  background: linear-gradient(120deg, #5bbcff 0%, rgba(96, 140, 255, 0.9) 47%, #e5a8ff 100%);
  box-shadow: 0 6px 28px rgba(172, 140, 255, 0.35);
  transform: translateY(-1px);
}
`;
