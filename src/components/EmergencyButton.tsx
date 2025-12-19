import { useState } from 'react';
import { AlertTriangle, Phone } from 'lucide-react';

interface EmergencyButtonProps {
  onClick: () => void;
}

export const EmergencyButton = ({ onClick }: EmergencyButtonProps) => {
  const [isPressed, setIsPressed] = useState(false);

  return (
    <div className="relative">
      {/* Pulse rings */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="absolute w-48 h-48 rounded-full bg-primary/20 animate-pulse-ring" />
        <div className="absolute w-48 h-48 rounded-full bg-primary/20 animate-pulse-ring" style={{ animationDelay: '0.5s' }} />
        <div className="absolute w-48 h-48 rounded-full bg-primary/20 animate-pulse-ring" style={{ animationDelay: '1s' }} />
      </div>
      
      {/* Main button */}
      <button
        onClick={onClick}
        onMouseDown={() => setIsPressed(true)}
        onMouseUp={() => setIsPressed(false)}
        onMouseLeave={() => setIsPressed(false)}
        className={`
          relative z-10 w-48 h-48 rounded-full
          bg-gradient-emergency
          flex flex-col items-center justify-center gap-3
          transition-all duration-200
          shadow-[0_0_60px_rgba(239,68,68,0.5)]
          hover:shadow-[0_0_80px_rgba(239,68,68,0.7)]
          hover:scale-105
          ${isPressed ? 'scale-95' : ''}
        `}
      >
        <AlertTriangle className="w-16 h-16 text-white" strokeWidth={2.5} />
        <div className="text-center">
          <p className="text-white font-display font-bold text-xl tracking-wider">EMERGENCY</p>
          <p className="text-white/80 font-bold text-lg tracking-widest">RESQ</p>
        </div>
      </button>

      {/* Call 108 hint */}
      <div className="absolute -bottom-20 left-1/2 -translate-x-1/2 flex items-center gap-2 text-muted-foreground">
        <Phone className="w-4 h-4" />
        <span className="text-sm">For immediate help, call 108</span>
      </div>
    </div>
  );
};
