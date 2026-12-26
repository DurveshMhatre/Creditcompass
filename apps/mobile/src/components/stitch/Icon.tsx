import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { stitchColors } from '../../theme/stitch';

type MaterialSymbolName =
  | 'add'
  | 'add_comment'
  | 'alarm_add'
  | 'alarm_on'
  | 'arrow_back'
  | 'arrow_forward'
  | 'bookmark_border'
  | 'brightness_auto'
  | 'bug_report'
  | 'calendar_today'
  | 'chat'
  | 'check'
  | 'check_circle'
  | 'chevron_right'
  | 'close'
  | 'contrast'
  | 'credit_card'
  | 'credit_card_off'
  | 'credit_score'
  | 'dark_mode'
  | 'description'
  | 'directions_car'
  | 'download'
  | 'edit'
  | 'error'
  | 'event'
  | 'expand_more'
  | 'fact_check'
  | 'flag'
  | 'forum'
  | 'help'
  | 'history'
  | 'home'
  | 'inbox'
  | 'info'
  | 'insights'
  | 'light_mode'
  | 'lock'
  | 'lock_clock'
  | 'lock_reset'
  | 'mail'
  | 'mark_email_read'
  | 'menu'
  | 'menu_book'
  | 'monitoring'
  | 'notifications'
  | 'notifications_off'
  | 'notifications_paused'
  | 'person'
  | 'pie_chart'
  | 'priority_high'
  | 'psychology'
  | 'radio_button_unchecked'
  | 'schedule'
  | 'school'
  | 'search'
  | 'send'
  | 'settings'
  | 'shield'
  | 'show_chart'
  | 'speed'
  | 'support_agent'
  | 'task_alt'
  | 'trending_up'
  | 'tune'
  | 'upload_file'
  | 'verified'
  | 'visibility'
  | 'wifi_off';

const ICON_MAP: Record<MaterialSymbolName, ComponentProps<typeof MaterialCommunityIcons>['name']> = {
  add: 'plus',
  add_comment: 'comment-plus-outline',
  alarm_add: 'alarm-plus',
  alarm_on: 'alarm-check',
  arrow_back: 'arrow-left',
  arrow_forward: 'arrow-right',
  bookmark_border: 'bookmark-outline',
  brightness_auto: 'theme-light-dark',
  bug_report: 'bug-outline',
  calendar_today: 'calendar',
  chat: 'chat-outline',
  check: 'check',
  check_circle: 'check-circle',
  chevron_right: 'chevron-right',
  close: 'close',
  contrast: 'theme-light-dark',
  credit_card: 'credit-card-outline',
  credit_card_off: 'credit-card-off-outline',
  credit_score: 'credit-card-check-outline',
  dark_mode: 'weather-night',
  description: 'file-document-outline',
  directions_car: 'car-outline',
  download: 'download',
  edit: 'pencil-outline',
  error: 'alert-circle-outline',
  event: 'calendar-blank-outline',
  expand_more: 'chevron-down',
  fact_check: 'clipboard-check-outline',
  flag: 'flag-outline',
  forum: 'forum-outline',
  help: 'help-circle-outline',
  history: 'history',
  home: 'home-outline',
  inbox: 'inbox-outline',
  info: 'information-outline',
  insights: 'chart-timeline-variant',
  light_mode: 'white-balance-sunny',
  lock: 'lock-outline',
  lock_clock: 'lock-clock',
  lock_reset: 'lock-reset',
  mail: 'email-outline',
  mark_email_read: 'email-check-outline',
  menu: 'menu',
  menu_book: 'book-open-page-variant-outline',
  monitoring: 'chart-line',
  notifications: 'bell-outline',
  notifications_off: 'bell-off-outline',
  notifications_paused: 'bell-off-outline',
  person: 'account-outline',
  pie_chart: 'chart-pie',
  priority_high: 'alert',
  psychology: 'brain',
  radio_button_unchecked: 'circle-outline',
  schedule: 'clock-outline',
  school: 'school-outline',
  search: 'magnify',
  send: 'send',
  settings: 'cog-outline',
  shield: 'shield-outline',
  show_chart: 'chart-line-variant',
  speed: 'speedometer',
  support_agent: 'headset',
  task_alt: 'check-circle-outline',
  trending_up: 'trending-up',
  tune: 'tune',
  upload_file: 'file-upload-outline',
  verified: 'check-decagram',
  visibility: 'eye-outline',
  wifi_off: 'wifi-off',
};

const glyphMap = (MaterialCommunityIcons as unknown as { glyphMap?: Record<string, number> }).glyphMap;

export interface IconProps {
  name: MaterialSymbolName | string;
  size?: number;
  color?: string;
  filled?: boolean;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/** Material Symbol styled icon backed by MaterialCommunityIcons with a safe fallback. */
export function Icon({
  name,
  size = 20,
  color = stitchColors.lightOnSurface,
  style,
  accessibilityLabel,
}: IconProps) {
  const mapped = ICON_MAP[name as MaterialSymbolName] ?? (glyphMap?.[name] ? name : 'circle-outline');
  const resolved = glyphMap && !glyphMap[mapped as string] ? 'circle-outline' : mapped;
  return (
    <MaterialCommunityIcons
      name={resolved as ComponentProps<typeof MaterialCommunityIcons>['name']}
      size={size}
      color={color}
      style={style}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessible={Boolean(accessibilityLabel)}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no'}
    />
  );
}
