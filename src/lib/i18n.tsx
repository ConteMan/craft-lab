import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AnnotationTag } from '../types';

export type Locale = 'zh-CN' | 'en';

const LOCALE_STORAGE_KEY = 'craft-lab-locale';

export type MessageParams = Record<string, string | number>;

const zhCN = {
  'app.title': 'Craft Lab — 桌面端设计拆解与升级工作台',
  'app.switchToEnglish': '切换到英文',
  'app.switchToChinese': '切换到中文',
  'app.close': '关闭',

  'gallery.title': 'Craft Lab',
  'gallery.subtitle': '外部产品拆解 · 自有项目诊断升级 · 多 Agent 协同工作台',
  'gallery.cliHint': 'pnpm study:context <slug>',
  'gallery.pendingCount': '{count} 条待处理批注',
  'gallery.allCount': '全部 ({count})',
  'gallery.studyCount': '外部拆解 ({count})',
  'gallery.upgradeCount': '项目升级 ({count})',
  'gallery.allStatuses': '全部状态',
  'gallery.agentHint': 'Skill: craft-lab · 任意 Agent 均可无缝读取上下文与批注',
  'gallery.emptyTitle': '当前筛选下还没有案例',
  'gallery.emptyHint':
    '新建拆解：pnpm study:new <slug> ｜ 导入升级：pnpm study:new <slug> --kind=upgrade',
  'gallery.upgradeBadge': '项目升级',
  'gallery.cardMeta': '{views} 视图 · {callouts} 标注',
  'gallery.cardPending': '{count} 待处理',
  'gallery.footer': 'Craft Lab v{version} · {commit}',
  'gallery.themeSystem': '工作台主题：跟随系统（{theme}）',
  'gallery.themeExplicit': '工作台主题：{theme}',
  'gallery.search': '搜索项目',
  'gallery.clearSearch': '清空搜索',
  'gallery.pendingFilter': '待处理批注 ({count})',
  'gallery.sort': '项目排序',
  'gallery.sortRecent': '最近更新',
  'gallery.sortPending': '待处理优先',
  'gallery.sortName': '名称 A–Z',
  'gallery.grid': '卡片网格',
  'gallery.list': '紧凑列表',
  'gallery.clearFilters': '清除筛选',
  'gallery.noProjects': '还没有项目',
  'gallery.created': '项目已创建',
  'gallery.saved': '项目信息已保存',
  'gallery.deleted': '案例已删除',
  'studyModal.create': '新建项目',
  'studyModal.edit': '编辑信息',
  'studyModal.close': '关闭弹窗',
  'studyModal.kind': '项目类型',
  'studyModal.study': '产品拆解',
  'studyModal.upgrade': '自有项目升级',
  'studyModal.slug': '项目标识 (slug)',
  'studyModal.slugHint': '以小写字母或数字开头，可包含小写字母、数字和连字符。',
  'studyModal.title': '标题',
  'studyModal.subtitle': '副标题',
  'studyModal.status': '状态',
  'studyModal.version': '版本',
  'studyModal.liveUrl': 'Live URL',
  'studyModal.sourceRepo': '本地仓库路径',
  'studyModal.tags': '标签',
  'studyModal.tagsHint': '用逗号分隔标签',
  'studyModal.cancel': '取消',
  'studyModal.save': '保存更改',
  'studyModal.saving': '正在保存…',
  'studyModal.delete': '删除案例',
  'studyModal.confirmDelete': '确认删除',
  'studyModal.deletePrompt': '将永久删除「{title}」的案例目录，包括截图、标注和批注。',
  'studyModal.deleting': '正在删除…',
  'studyModal.titleRequired': '请输入标题。',
  'studyModal.invalidLiveUrl': '请输入 HTTP、HTTPS 或 file URL，也可使用 /_local/ 或 /_live/ 路径。',
  'studyModal.slugExists': '项目标识已被占用。请换一个标识。',
  'studyModal.studyMissing': '找不到这个案例。请刷新画廊后再试。',
  'studyModal.invalidRequest': '有字段的格式不正确，请检查后重试。',
  'studyModal.requestFailed': '操作未完成。请检查工作台服务后重试。',

  'status.study.deconstructing': '拆解中',
  'status.study.deconstructingDesc': '取证截图、分析结构骨架与空间标注',
  'status.study.replicating': '复刻中',
  'status.study.replicatingDesc': '编写可交互复刻 / .pen 还原并对照批注微调',
  'status.study.distilled': '已沉淀',
  'status.study.distilledDesc': '完成设计系统 Token 抽离且批注清零，可复用',
  'status.study.archived': '已归档',
  'status.study.archivedDesc': '阶段性暂停或仅保留历史参考',
  'status.upgrade.diagnosing': '现状诊断',
  'status.upgrade.diagnosingDesc': '导入现有界面，通过空间标注与批注定位视觉/交互问题',
  'status.upgrade.exploring': '方案推演',
  'status.upgrade.exploringDesc': '结合参考标杆输出多版改版草案与调参验证',
  'status.upgrade.iterating': '迭代中',
  'status.upgrade.iteratingDesc': '按批注清单逐项改造并对照原版验收细节',
  'status.upgrade.review': '待验收',
  'status.upgrade.reviewDesc': '改版完成，等待最终走查并同步回真实仓库',
  'status.upgrade.merged': '已合入',
  'status.upgrade.mergedDesc': '设计升级已合入目标业务仓库',
  'status.customDesc': '自定义状态',

  'stage.backGallery': '画廊',
  'stage.statusSwitchTitle': '切换研究阶段（自动写入 manifest.json）',
  'stage.statusMenuStudy': '外部拆解阶段（支持自定义 · 写入 manifest.json）',
  'stage.statusMenuUpgrade': '项目升级阶段（支持自定义 · 写入 manifest.json）',
  'stage.statusCustomPlaceholder': '输入自定义状态，回车保存…',
  'stage.statusApply': '设定',
  'stage.progressLabel': '进度：',
  'stage.progressShotsDone': '✓ 截图',
  'stage.progressShotsEmpty': '○ 截图',
  'stage.progressCalloutsDone': '✓ {count} 标注',
  'stage.progressCalloutsEmpty': '○ 标注',
  'stage.progressSystemDone': '✓ 设计系统',
  'stage.progressSystemEmpty': '○ 设计系统',
  'stage.progressInboxClear': '✓ 批注清零',
  'stage.progressInboxPending': '{count} 待处理',
  'stage.docsButton': '文档 · 规范',
  'stage.docsOpenTitle': '打开标注文档与设计系统规范 (快捷键 D)',
  'stage.focusToggleTitle': '模拟 macOS 窗口激活 / 失焦态',
  'stage.focused': '聚焦态',
  'stage.blurred': '失焦态',
  'stage.themeToggleTitle': '切换标本主题',
  'stage.themeLight': '浅色',
  'stage.themeDark': '深色',
  'stage.openDesignTitle': '在 Finder / pen.dev 中打开设计目录',
  'stage.designLabel': '.pen',
  'stage.inboxButton': '批注清单',
  'stage.referenceShot': '原版参考图',
  'stage.liveReplica': '实时复刻',
  'stage.shotAlt': '原版参考截图',
  'stage.overlayAlt': '参考截图',
  'stage.expandPage': '展开整页',
  'stage.restoreHeight': '还原高度',
  'stage.expandPageTitle': '一键展开或还原整页高度',
  'stage.refreshPreviewTitle': '刷新实时预览',
  'stage.loadingSpecimen': '加载复刻组件…',
  'stage.resizeHeightTitle': '上下拖拽自由拉伸窗口高度',
  'stage.diffTitle': '参考图对照',
  'stage.diffEmpty': '将原软件截图放入 {path} 即可在此并排或叠加对照。',
  'stage.diffSideBySide': '并排',
  'stage.diffOverlay': '叠加',
  'stage.diffDifference': '反差',
  'stage.diffOpacity': '叠加透明度',
  'stage.benchTitle': '实时参数实验台',
  'stage.benchReset': '重置',
  'stage.benchEmpty': '在 manifest.json 的 tokens 中添加滑块定义即可实时调参。',
  'stage.inboxTitle': '批注收件箱',
  'stage.inboxCliHint': 'pnpm study:inbox 供 Agent 读取',
  'stage.inboxEmpty': '切换到底栏「批注」模式，点击活界面任意区域即可留下批注。',
  'stage.minimapFitTitle': '点击自适应居中 (快捷键 F)',
  'stage.zoomOutTitle': '缩小 (⌘-)',
  'stage.zoomResetTitle': '重置为 100% (⌘0)',
  'stage.zoomInTitle': '放大 (⌘+)',
  'stage.zoomFitTitle': '自适应画布 (F)',
  'stage.dockViews': '视图',
  'stage.dockCallouts': '标注',
  'stage.allCallouts': '全部标注',
  'stage.allCalloutsCount': '全部标注 ({count})',
  'stage.modeInteract': '交互',
  'stage.modeSpec': '拆解',
  'stage.modeAnnotate': '批注',
  'stage.modeDiff': '对照',
  'stage.modeBench': '调参',
  'stage.modeKeyInteract': '1',
  'stage.modeKeySpec': '2',
  'stage.modeKeyAnnotate': '3',
  'stage.modeKeyDiff': '4',
  'stage.modeKeyBench': '5',

  'annotation.tagTweak': '调整',
  'annotation.tagAdopt': '采纳',
  'annotation.tagQuestion': '疑问',
  'annotation.tagPattern': '沉淀模式',
  'annotation.reopenTitle': '重新打开',
  'annotation.resolveTitle': '标记已处理',
  'annotation.deleteTitle': '删除批注',
  'annotation.resolutionPrefix': '处理结果：',
  'annotation.notePlaceholder': '写下你的批注（⌘+Enter 保存，自动写入 annotations.json）',
  'annotation.cancel': '取消',
  'annotation.saving': '保存中…',
  'annotation.save': '保存批注',

  'callout.cancel': '取消',
  'callout.saving': '保存…',
  'callout.save': '保存',
  'callout.copyTitle': '复制标注内容',
  'callout.editTitle': '编辑标题与内容',
  'callout.titleField': '标注标题',
  'callout.noteField': '标注内容',

  'doc.calloutsTab': '标注文档 ({count})',
  'doc.systemTab': '设计系统',
  'doc.searchPlaceholder': '筛选标注标题或内容…',
  'doc.copyAllTitle': '将所有标注复制为 Markdown',
  'doc.copied': '已复制',
  'doc.copyMarkdown': '复制 MD',
  'doc.noMatches': '没有匹配的标注内容',
  'doc.cancel': '取消',
  'doc.saving': '保存…',
  'doc.save': '保存',
  'doc.focusTitle': '在画布中定位并高亮',
  'doc.copyItemTitle': '复制该条标注',
  'doc.editItemTitle': '修改标题和内容',
  'doc.markdownHeading': '# {title} — 拆解标注',
  'doc.markdownItem': '**{title}**：{note}',
  'doc.systemEmpty':
    '在 {file} 中补充颜色、字体、圆角与间距定义即可自动渲染标准化设计系统。',
  'doc.fontsHeading': '字体家族 · Fonts',
  'doc.fontUi': 'UI Sans',
  'doc.fontMono': 'Monospace',
  'doc.colorsHeading': '颜色与表面层级 · Colors',
  'doc.colorLightTitle': '浅色：{value}',
  'doc.colorDarkTitle': '深色：{value}',
  'doc.copyLightTitle': '点击复制浅色值',
  'doc.copyDarkTitle': '点击复制深色值',
  'doc.typographyHeading': '字号与字重标尺 · Typography',
  'doc.typographyCopied': '已复制 CSS',
  'doc.typographyMetrics': '{size} · {weight} · LH {lineHeight}',
  'doc.radiiHeading': '圆角阶梯 · Border Radius',
  'doc.spacingHeading': '间距与尺寸 · Spacing',
  'doc.principlesHeading': '提炼规则 · Principles',
} as const;

const en: { [K in keyof typeof zhCN]: string } = {
  'app.title': 'Craft Lab — Desktop & Web Design Teardown Workbench',
  'app.switchToEnglish': 'Switch to English',
  'app.switchToChinese': 'Switch to Chinese',
  'app.close': 'Close',

  'gallery.title': 'Craft Lab',
  'gallery.subtitle':
    'Product teardowns, project upgrades, and a shared bench for multiple agents',
  'gallery.cliHint': 'pnpm study:context <slug>',
  'gallery.pendingCount': '{count} pending annotations',
  'gallery.allCount': 'All ({count})',
  'gallery.studyCount': 'Studies ({count})',
  'gallery.upgradeCount': 'Upgrades ({count})',
  'gallery.allStatuses': 'All statuses',
  'gallery.agentHint': 'Skill: craft-lab · any agent can read study context and annotations',
  'gallery.emptyTitle': 'No studies match this filter',
  'gallery.emptyHint':
    'New study: pnpm study:new <slug>  |  Import an upgrade: pnpm study:new <slug> --kind=upgrade',
  'gallery.upgradeBadge': 'Upgrade',
  'gallery.cardMeta': '{views} views · {callouts} callouts',
  'gallery.cardPending': '{count} pending',
  'gallery.footer': 'Craft Lab v{version} · {commit}',
  'gallery.themeSystem': 'Workbench theme: System ({theme})',
  'gallery.themeExplicit': 'Workbench theme: {theme}',
  'gallery.search': 'Search projects',
  'gallery.clearSearch': 'Clear search',
  'gallery.pendingFilter': 'Pending annotations ({count})',
  'gallery.sort': 'Sort projects',
  'gallery.sortRecent': 'Recently updated',
  'gallery.sortPending': 'Most pending first',
  'gallery.sortName': 'Name A–Z',
  'gallery.grid': 'Card grid',
  'gallery.list': 'Compact list',
  'gallery.clearFilters': 'Clear filters',
  'gallery.noProjects': 'No projects yet',
  'gallery.created': 'Project created',
  'gallery.saved': 'Project information saved',
  'gallery.deleted': 'Case deleted',
  'studyModal.create': 'New project',
  'studyModal.edit': 'Edit information',
  'studyModal.close': 'Close dialog',
  'studyModal.kind': 'Project type',
  'studyModal.study': 'Product study',
  'studyModal.upgrade': 'Upgrade my project',
  'studyModal.slug': 'Project slug',
  'studyModal.slugHint': 'Start with a lowercase letter or digit. Use lowercase letters, digits, and hyphens.',
  'studyModal.title': 'Title',
  'studyModal.subtitle': 'Subtitle',
  'studyModal.status': 'Status',
  'studyModal.version': 'Version',
  'studyModal.liveUrl': 'Live URL',
  'studyModal.sourceRepo': 'Local repository path',
  'studyModal.tags': 'Tags',
  'studyModal.tagsHint': 'Separate tags with commas',
  'studyModal.cancel': 'Cancel',
  'studyModal.save': 'Save changes',
  'studyModal.saving': 'Saving…',
  'studyModal.delete': 'Delete case',
  'studyModal.confirmDelete': 'Confirm deletion',
  'studyModal.deletePrompt': 'This permanently deletes the case directory for “{title}”, including screenshots, callouts, and annotations.',
  'studyModal.deleting': 'Deleting…',
  'studyModal.titleRequired': 'Enter a title.',
  'studyModal.invalidLiveUrl': 'Enter an HTTP, HTTPS, or file URL, or use a /_local/ or /_live/ path.',
  'studyModal.slugExists': 'That project slug is taken. Choose another one.',
  'studyModal.studyMissing': 'This case could not be found. Refresh the gallery and try again.',
  'studyModal.invalidRequest': 'A field has an invalid format. Check the form and try again.',
  'studyModal.requestFailed': 'The action could not be completed. Check that the workbench is running and try again.',

  'status.study.deconstructing': 'Deconstructing',
  'status.study.deconstructingDesc': 'Capture screenshots, map the structure, and place spatial callouts',
  'status.study.replicating': 'Replicating',
  'status.study.replicatingDesc': 'Build an interactive replica or .pen reconstruction and tune it against annotations',
  'status.study.distilled': 'Distilled',
  'status.study.distilledDesc': 'Design tokens are extracted and annotations are clear; ready to reuse',
  'status.study.archived': 'Archived',
  'status.study.archivedDesc': 'Paused, or kept only as historical reference',
  'status.upgrade.diagnosing': 'Diagnosing',
  'status.upgrade.diagnosingDesc': 'Import the current UI and locate visual or interaction issues with callouts and annotations',
  'status.upgrade.exploring': 'Exploring',
  'status.upgrade.exploringDesc': 'Draft revisions against a reference study and check them with live tokens',
  'status.upgrade.iterating': 'Iterating',
  'status.upgrade.iteratingDesc': 'Work through the annotation list and check details against the original',
  'status.upgrade.review': 'Pending review',
  'status.upgrade.reviewDesc': 'The revision is ready for a final pass before it is synced to the product repo',
  'status.upgrade.merged': 'Merged',
  'status.upgrade.mergedDesc': 'The design upgrade has landed in the target product repository',
  'status.customDesc': 'Custom status',

  'stage.backGallery': 'Gallery',
  'stage.statusSwitchTitle': 'Change the study stage (written to manifest.json)',
  'stage.statusMenuStudy': 'Study stages (custom values allowed · written to manifest.json)',
  'stage.statusMenuUpgrade': 'Upgrade stages (custom values allowed · written to manifest.json)',
  'stage.statusCustomPlaceholder': 'Custom status, then press Enter…',
  'stage.statusApply': 'Set',
  'stage.progressLabel': 'Progress:',
  'stage.progressShotsDone': '✓ Shots',
  'stage.progressShotsEmpty': '○ Shots',
  'stage.progressCalloutsDone': '✓ {count} callouts',
  'stage.progressCalloutsEmpty': '○ Callouts',
  'stage.progressSystemDone': '✓ Design system',
  'stage.progressSystemEmpty': '○ Design system',
  'stage.progressInboxClear': '✓ Annotations clear',
  'stage.progressInboxPending': '{count} pending',
  'stage.docsButton': 'Docs',
  'stage.docsOpenTitle': 'Open callout notes and the design system (shortcut D)',
  'stage.focusToggleTitle': 'Simulate a focused or blurred macOS window',
  'stage.focused': 'Focused',
  'stage.blurred': 'Blurred',
  'stage.themeToggleTitle': 'Toggle specimen theme',
  'stage.themeLight': 'Light',
  'stage.themeDark': 'Dark',
  'stage.openDesignTitle': 'Open the design folder in Finder / pen.dev',
  'stage.designLabel': '.pen',
  'stage.inboxButton': 'Annotations',
  'stage.referenceShot': 'Reference',
  'stage.liveReplica': 'Live replica',
  'stage.shotAlt': 'Original reference screenshot',
  'stage.overlayAlt': 'Reference screenshot',
  'stage.expandPage': 'Expand page',
  'stage.restoreHeight': 'Restore height',
  'stage.expandPageTitle': 'Expand to full page height, or restore it',
  'stage.refreshPreviewTitle': 'Reload the live preview',
  'stage.loadingSpecimen': 'Loading specimen…',
  'stage.resizeHeightTitle': 'Drag up or down to resize the window height',
  'stage.diffTitle': 'Reference compare',
  'stage.diffEmpty': 'Put original screenshots in {path} to compare them side by side or as an overlay.',
  'stage.diffSideBySide': 'Side by side',
  'stage.diffOverlay': 'Overlay',
  'stage.diffDifference': 'Difference',
  'stage.diffOpacity': 'Overlay opacity',
  'stage.benchTitle': 'Token bench',
  'stage.benchReset': 'Reset',
  'stage.benchEmpty': 'Add slider definitions under tokens in manifest.json to tune values live.',
  'stage.inboxTitle': 'Annotation inbox',
  'stage.inboxCliHint': 'pnpm study:inbox for agents',
  'stage.inboxEmpty': 'Switch the dock to Annotate, then click anywhere on the live UI to leave a note.',
  'stage.minimapFitTitle': 'Click to fit and center (shortcut F)',
  'stage.zoomOutTitle': 'Zoom out (⌘-)',
  'stage.zoomResetTitle': 'Reset to 100% (⌘0)',
  'stage.zoomInTitle': 'Zoom in (⌘+)',
  'stage.zoomFitTitle': 'Fit canvas (F)',
  'stage.dockViews': 'View',
  'stage.dockCallouts': 'Callouts',
  'stage.allCallouts': 'All callouts',
  'stage.allCalloutsCount': 'All callouts ({count})',
  'stage.modeInteract': 'Interact',
  'stage.modeSpec': 'Spec',
  'stage.modeAnnotate': 'Annotate',
  'stage.modeDiff': 'Compare',
  'stage.modeBench': 'Bench',
  'stage.modeKeyInteract': '1',
  'stage.modeKeySpec': '2',
  'stage.modeKeyAnnotate': '3',
  'stage.modeKeyDiff': '4',
  'stage.modeKeyBench': '5',

  'annotation.tagTweak': 'Tweak',
  'annotation.tagAdopt': 'Adopt',
  'annotation.tagQuestion': 'Question',
  'annotation.tagPattern': 'Pattern',
  'annotation.reopenTitle': 'Reopen',
  'annotation.resolveTitle': 'Mark resolved',
  'annotation.deleteTitle': 'Delete annotation',
  'annotation.resolutionPrefix': 'Resolution: ',
  'annotation.notePlaceholder': 'Write an annotation (⌘+Enter saves it to annotations.json)',
  'annotation.cancel': 'Cancel',
  'annotation.saving': 'Saving…',
  'annotation.save': 'Save annotation',

  'callout.cancel': 'Cancel',
  'callout.saving': 'Saving…',
  'callout.save': 'Save',
  'callout.copyTitle': 'Copy callout',
  'callout.editTitle': 'Edit title and note',
  'callout.titleField': 'Callout title',
  'callout.noteField': 'Callout note',

  'doc.calloutsTab': 'Callouts ({count})',
  'doc.systemTab': 'Design system',
  'doc.searchPlaceholder': 'Filter callout titles or notes…',
  'doc.copyAllTitle': 'Copy every callout as Markdown',
  'doc.copied': 'Copied',
  'doc.copyMarkdown': 'Copy MD',
  'doc.noMatches': 'No matching callouts',
  'doc.cancel': 'Cancel',
  'doc.saving': 'Saving…',
  'doc.save': 'Save',
  'doc.focusTitle': 'Locate and highlight on the canvas',
  'doc.copyItemTitle': 'Copy this callout',
  'doc.editItemTitle': 'Edit title and note',
  'doc.markdownHeading': '# {title} — Spec notes',
  'doc.markdownItem': '**{title}**: {note}',
  'doc.systemEmpty': 'Add colors, fonts, radii, and spacing in {file} to render the design system.',
  'doc.fontsHeading': 'Fonts',
  'doc.fontUi': 'UI Sans',
  'doc.fontMono': 'Monospace',
  'doc.colorsHeading': 'Colors and surfaces',
  'doc.colorLightTitle': 'Light: {value}',
  'doc.colorDarkTitle': 'Dark: {value}',
  'doc.copyLightTitle': 'Copy the light value',
  'doc.copyDarkTitle': 'Copy the dark value',
  'doc.typographyHeading': 'Typography',
  'doc.typographyCopied': 'CSS copied',
  'doc.typographyMetrics': '{size} · {weight} · LH {lineHeight}',
  'doc.radiiHeading': 'Border radius',
  'doc.spacingHeading': 'Spacing',
  'doc.principlesHeading': 'Principles',
};

export type MessageKey = keyof typeof zhCN;
export type Translate = (key: MessageKey, params?: MessageParams) => string;

export const annotationTagKeys = {
  tweak: 'annotation.tagTweak',
  adopt: 'annotation.tagAdopt',
  question: 'annotation.tagQuestion',
  pattern: 'annotation.tagPattern',
} as const satisfies Record<AnnotationTag, MessageKey>;

const messages: Record<Locale, { [K in MessageKey]: string }> = {
  'zh-CN': zhCN,
  en,
};

function readStoredLocale(): Locale {
  if (typeof window === 'undefined') return 'zh-CN';
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === 'zh-CN' || stored === 'en') return stored;
  } catch {
    // localStorage can throw in private browsing.
  }
  return 'zh-CN';
}

function formatMessage(template: string, params?: MessageParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: Translate;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readStoredLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage failures; the in-memory locale still applies.
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((current) => (current === 'zh-CN' ? 'en' : 'zh-CN'));
  }, []);

  const t = useCallback(
    (key: MessageKey, params?: MessageParams) => formatMessage(messages[locale][key], params),
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, toggleLocale, t }),
    [locale, setLocale, toggleLocale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return value;
}
