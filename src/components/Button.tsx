import { Text } from '@components/Text';
import { cn } from '@utils/cn';
import { LucideIcon } from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleProp,
  TextStyle,
  View,
} from 'react-native';
import { useTheme } from 'src/theme/ThemeProvider';
import { palette } from 'src/theme/palette';

type Variant =
  | 'primary'
  | 'faded'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'danger';

/** Variants that follow the Figma Button component (default/faded/outline/disabled). */
const FIGMA_VARIANTS: ReadonlySet<Variant> = new Set([
  'primary',
  'faded',
  'outline',
]);

const FIGMA_TITLE_COLOR: Partial<Record<Variant, string>> = {
  primary: palette.white,
  faded: palette.brand,
  outline: palette.ink,
};

interface ButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  /** Per-use title overrides (e.g. a smaller size inside a card). */
  titleStyle?: StyleProp<TextStyle>;
}

const containerVariants: Record<Variant, string> = {
  primary: 'bg-primary-500 rounded-[17px] h-[60px] px-6 justify-center',
  faded: 'bg-[#B2EBDE] rounded-[17px] h-[60px] px-6 justify-center',
  outline:
    'bg-transparent rounded-[17px] h-[60px] px-6 justify-center border border-[#AFAFAF]',
  secondary: 'bg-neutral-100 rounded-2xl px-6 py-4',
  ghost: 'bg-transparent rounded-2xl px-6 py-4 border border-neutral-200',
  danger: 'bg-error rounded-2xl px-6 py-4',
};

const titleVariants: Record<Variant, string> = {
  primary: 'flex items-center text-neutral-0 text-center',
  faded: 'flex items-center text-center',
  outline: 'flex items-center text-center',
  secondary: 'flex items-center text-neutral-800 text-center',
  ghost: 'flex items-center text-neutral-700 text-center',
  danger: 'flex items-center text-neutral-0 text-center',
};

export function Button({
  title,
  variant = 'primary',
  loading = false,
  icon: Icon,
  disabled = false,
  className,
  titleStyle: titleStyleOverride,
  onPress,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const { colors } = useTheme();
  const isFigma = FIGMA_VARIANTS.has(variant);
  // Figma "disabled" state: lighter brand fill, 80% white title (not opacity).
  const showFigmaDisabled = isFigma && disabled && !loading;
  const titleStyle = isFigma
    ? {
        fontFamily: 'InstrumentSans_500Medium',
        color: showFigmaDisabled
          ? 'rgba(255,255,255,0.8)'
          : FIGMA_TITLE_COLOR[variant],
      }
    : undefined;
  const spinnerColor =
    variant === 'primary' || variant === 'danger'
      ? colors.background
      : colors.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      className={cn(
        containerVariants[variant],
        showFigmaDisabled && 'bg-[#6EB5A4] border-0',
        isDisabled && !isFigma && 'opacity-50',
        className,
        'align-center'
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} />
      ) : (
        <View className='flex items-center align-center gap-1'>
          {Icon ? (
            <View
              className={cn('flex-row items-center gap-2', title ? 'mt-1' : '')}
            >
              <Text
                variant='button'
                className={titleVariants[variant]}
                style={[titleStyle, titleStyleOverride]}
              >
                {title}
              </Text>
              <Icon
                size={20}
                strokeWidth={2}
                color={titleStyle?.color ?? spinnerColor}
              />
            </View>
          ) : (
            <Text
              variant='button'
              className={titleVariants[variant]}
              style={[titleStyle, titleStyleOverride]}
            >
              {title}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}
