import React from 'react';

interface OmServicesLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

export function OmServicesLogo({ className = '', size = 'xl' }: OmServicesLogoProps) {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-14 h-14',
    '2xl': 'w-16 h-16'
  };

  return (
    <div className={`${sizeClasses[size]} ${className}`}>
      <img
        src="./logo.png"
        alt="Om Services Logo"
        className="w-full h-full object-contain rounded-xl shadow-md hover:shadow-lg transition-shadow duration-300"
        onError={(e) => {
          // Fallback to a simple text logo if image fails to load
          const target = e.target as HTMLImageElement;
          target.style.display = 'none';
          const parent = target.parentElement;
          if (parent) {
            parent.innerHTML = `
              <div class="w-full h-full bg-gradient-to-br from-orange-600 to-red-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg ${size === '2xl' ? 'text-2xl' : size === 'xl' ? 'text-xl' : size === 'lg' ? 'text-lg' : 'text-base'}">
                OM
              </div>
            `;
          }
        }}
      />
    </div>
  );
}