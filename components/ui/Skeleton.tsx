// components/ui/Skeleton.tsx
import React from 'react';

type SkeletonVariant = 'text' | 'circular' | 'rectangular' | 'rounded';
type SkeletonAnimation = 'pulse' | 'wave' | 'none';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * Width of the skeleton (CSS value)
   */
  width?: string | number;
  
  /**
   * Height of the skeleton (CSS value)
   */
  height?: string | number;
  
  /**
   * Variant of the skeleton shape
   * @default 'rectangular'
   */
  variant?: SkeletonVariant;
  
  /**
   * Animation type
   * @default 'pulse'
   */
  animation?: SkeletonAnimation;
  
  /**
   * Number of skeleton lines to render (useful for text variants)
   */
  count?: number;
  
  /**
   * Custom border radius (overrides variant)
   */
  borderRadius?: string | number;
  
  /**
   * Base color of the skeleton
   */
  baseColor?: string;
  
  /**
   * Highlight color for wave animation
   */
  highlightColor?: string;
  
  /**
   * Duration of animation in seconds
   * @default 1.5
   */
  duration?: number;
}

const Skeleton: React.FC<SkeletonProps> = ({
  width,
  height,
  variant = 'rectangular',
  animation = 'pulse',
  count = 1,
  borderRadius,
  baseColor = '#e5e7eb',
  highlightColor = '#f3f4f6',
  duration = 1.5,
  className = '',
  style,
  ...props
}) => {
  // Generate variant-specific styles
  const getVariantStyles = (): React.CSSProperties => {
    const baseStyles: React.CSSProperties = {
      width: typeof width === 'number' ? `${width}px` : width,
      height: typeof height === 'number' ? `${height}px` : height,
      backgroundColor: baseColor,
      animationDuration: `${duration}s`,
    };

    switch (variant) {
      case 'text':
        return {
          ...baseStyles,
          height: height || '1em',
          width: width || '100%',
          borderRadius: borderRadius || '4px',
          marginBottom: '0.5em',
        };
      case 'circular':
        const size = width || height || '40px';
        return {
          ...baseStyles,
          width: size,
          height: size,
          borderRadius: '50%',
        };
      case 'rounded':
        return {
          ...baseStyles,
          borderRadius: borderRadius || '8px',
        };
      case 'rectangular':
      default:
        return {
          ...baseStyles,
          borderRadius: borderRadius || '4px',
        };
    }
  };

  // Generate animation classes
  const getAnimationClass = (): string => {
    switch (animation) {
      case 'pulse':
        return 'animate-pulse';
      case 'wave':
        return 'skeleton-wave';
      case 'none':
        return '';
      default:
        return 'animate-pulse';
    }
  };

  const skeletonStyles = {
    ...getVariantStyles(),
    ...style,
  };

  // Render multiple skeletons if count > 1
  if (count > 1) {
    return (
      <div className="skeleton-group">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className={`skeleton ${getAnimationClass()} ${className}`}
            style={skeletonStyles}
            {...props}
          />
        ))}
        <style jsx>{`
          .skeleton-group {
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
          }
        `}</style>
      </div>
    );
  }

  return (
    <>
      <div
        className={`skeleton ${getAnimationClass()} ${className}`}
        style={skeletonStyles}
        {...props}
      />
      {animation === 'wave' && (
        <style jsx>{`
          @keyframes wave {
            0% {
              background-position: -200% 0;
            }
            100% {
              background-position: 200% 0;
            }
          }

          .skeleton-wave {
            background: linear-gradient(
              90deg,
              ${baseColor} 0%,
              ${highlightColor} 50%,
              ${baseColor} 100%
            );
            background-size: 200% 100%;
            animation: wave ${duration}s ease-in-out infinite;
          }
        `}</style>
      )}
    </>
  );
};

// Preset components for common use cases
export const SkeletonText: React.FC<Omit<SkeletonProps, 'variant'>> = (props) => (
  <Skeleton variant="text" {...props} />
);

export const SkeletonCircle: React.FC<Omit<SkeletonProps, 'variant'>> = (props) => (
  <Skeleton variant="circular" {...props} />
);

export const SkeletonAvatar: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <Skeleton variant="circular" width={size} height={size} />
);

export const SkeletonCard: React.FC = () => (
  <div className="skeleton-card p-4 border rounded-lg">
    <div className="flex items-start gap-4">
      <SkeletonAvatar size={48} />
      <div className="flex-1">
        <SkeletonText width="60%" height={20} />
        <SkeletonText width="40%" height={16} />
        <SkeletonText count={3} className="mt-4" />
      </div>
    </div>
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number; columns?: number }> = ({
  rows = 5,
  columns = 4,
}) => (
  <div className="skeleton-table space-y-3">
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <div key={rowIndex} className="flex gap-4">
        {Array.from({ length: columns }).map((_, colIndex) => (
          <Skeleton
            key={colIndex}
            width={`${100 / columns}%`}
            height={40}
            variant="rounded"
          />
        ))}
      </div>
    ))}
  </div>
);

export default Skeleton;