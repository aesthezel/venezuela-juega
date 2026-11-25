import { memo } from 'preact/compat';
import { useFireflyOverlay } from '@/common/hooks/FireflyContext';
import Firefly from './Firefly';

const FireflyOverlay = () => {
  const { otherFireflies } = useFireflyOverlay();

  if (otherFireflies.length === 0) return null;

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-[-1] overflow-hidden select-none">
      {otherFireflies.map((f) => (
        <Firefly 
          key={f.playerId.toHexString()} 
          id={f.playerId.toHexString()} 
          x={f.x} 
          y={f.y} 
        />
      ))}
    </div>
  );
};

export default memo(FireflyOverlay);
