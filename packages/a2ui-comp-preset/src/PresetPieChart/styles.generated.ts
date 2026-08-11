/* eslint-disable max-len */
/** 由 scripts/build.mjs 从 PresetPieChart/index.less 生成，请勿手改 */
export default "/**\n * host 作为 Row/PresetRow 的 flex 子项时无固有宽度，会塌成 0；\n * 默认参与横向分配，并保留最小宽度，避免饼图被压到不可读后截断。\n * 样式注入在父级 ShadowRoot，故用自定义元素标签选择器命中 host。\n */\na2ui-preset-pie-chart {\n  flex: 1 1 200px;\n  min-width: 160px;\n  display: block;\n  box-sizing: border-box;\n  overflow: visible;\n}\n.preset-pie-chart {\n  width: 100%;\n  min-height: 200px;\n  box-sizing: border-box;\n  overflow: visible;\n}\n";
