import { memo } from 'preact/compat';
import { useFireflyOverlay } from '@/common/hooks/FireflyContext';
import Firefly from './Firefly';

const FireflyOverlay = () => {
  const { otherFireflies } = useFireflyOverlay();

  if (otherFireflies.length === 0) return null;

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none z-[-1] overflow-hidden select-none">
      {otherFireflies.map((f) => {
        const id = f.playerId.toHexString();
        return <Firefly key={id} id={id} x={f.x} y={f.y} />;
      })}
    </div>
  );
};

export default memo(FireflyOverlay);
