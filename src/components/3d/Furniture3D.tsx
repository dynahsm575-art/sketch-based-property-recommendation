import { RoomType, FurnitureType, FurnitureVariant, Theme } from '@/types/floorplan';
import { SCALE } from './constants';
import { ThreeEvent } from '@react-three/fiber';
import { THEME_PALETTES } from '@/lib/furnitureVariants';

interface Furniture3DProps {
  furniture: {
    type: FurnitureType;
    position: { x: number; y: number };
    width: number;
    height: number;
    id?: string;
    variant?: FurnitureVariant;
    theme?: Theme;
    rotation?: number;
  };
  roomCenter: { x: number; y: number };
  roomType: RoomType;
  isSelected?: boolean;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  /** Apartment-wide theme; per-furniture theme overrides if present. */
  theme?: Theme;
}

export function Furniture3D({ furniture, roomCenter, roomType, isSelected = false, onClick, theme: apartmentTheme }: Furniture3DProps) {
  const { type, position, width, height, variant } = furniture;
  // Apartment theme drives material/colors; per-piece theme is only used as a last-resort override.
  const theme: Theme = apartmentTheme ?? furniture.theme ?? 'modern';
  const palette = THEME_PALETTES[theme];

  const posX = (position.x - roomCenter.x + width / 2) * SCALE;
  const posZ = (position.y - roomCenter.y + height / 2) * SCALE;
  const w = width * SCALE;
  const d = height * SCALE;

  const renderFurniture = () => {
    switch (type) {
      case 'bed':
        return renderBed(w, d, variant ?? 'modern', palette);

      case 'nightstand':
        return (
          <group position={[0, 0.25, 0]}>
            <mesh castShadow>
              <boxGeometry args={[w, 0.5, d]} />
              <meshStandardMaterial color={palette.wood} roughness={palette.roughness} metalness={palette.metalness} />
            </mesh>
            <mesh position={[0, 0, d * 0.51]} castShadow>
              <boxGeometry args={[w * 0.8, 0.15, 0.02]} />
              <meshStandardMaterial color={palette.woodDark} roughness={palette.roughness} />
            </mesh>
            <mesh position={[0, 0.35, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.08, 0.2, 8]} />
              <meshStandardMaterial color={palette.metal} metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        );

      case 'wardrobe':
        return (
          <group position={[0, 1, 0]}>
            <mesh castShadow>
              <boxGeometry args={[w, 2, d]} />
              <meshStandardMaterial color={palette.wood} roughness={palette.roughness} metalness={palette.metalness} />
            </mesh>
            <mesh position={[0, 0, d * 0.51]} castShadow>
              <boxGeometry args={[0.02, 1.8, 0.01]} />
              <meshStandardMaterial color={palette.woodDark} />
            </mesh>
            <mesh position={[-w * 0.15, 0, d * 0.52]} castShadow>
              <boxGeometry args={[0.02, 0.15, 0.02]} />
              <meshStandardMaterial color={palette.metal} metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[w * 0.15, 0, d * 0.52]} castShadow>
              <boxGeometry args={[0.02, 0.15, 0.02]} />
              <meshStandardMaterial color={palette.metal} metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        );

      case 'sofa':
        return renderSofa(w, d, (variant as any) ?? '3-seat', palette);

      case 'coffee-table':
        return renderTable(w, d, (variant as any) ?? 'coffee', palette, 'low');

      case 'dining-table':
        return renderTable(w, d, (variant as any) ?? 'dining', palette, 'high');

      case 'tv-unit':
        return (
          <group position={[0, 0.25, 0]}>
            <mesh castShadow>
              <boxGeometry args={[w, 0.4, d]} />
              <meshStandardMaterial color={palette.woodDark} roughness={0.4} metalness={palette.metalness} />
            </mesh>
            <mesh position={[0, 0.6, 0]} castShadow>
              <boxGeometry args={[w * 0.9, 0.6, 0.05]} />
              <meshStandardMaterial color="#111111" roughness={0.1} metalness={0.2} />
            </mesh>
          </group>
        );

      case 'rug':
        return (
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[w, d]} />
            <meshStandardMaterial color={palette.fabricAccent} roughness={0.95} metalness={0.0} />
          </mesh>
        );

      case 'desk':
        return (
          <group position={[0, 0.4, 0]}>
            <mesh castShadow>
              <boxGeometry args={[w, 0.05, d]} />
              <meshStandardMaterial color={palette.wood} roughness={palette.roughness} />
            </mesh>
            {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => (
              <mesh key={i} position={[(w / 2 - 0.05) * x, -0.2, (d / 2 - 0.05) * z]} castShadow>
                <boxGeometry args={[0.05, 0.4, 0.05]} />
                <meshStandardMaterial color={palette.woodDark} />
              </mesh>
            ))}
          </group>
        );

      case 'chair':
        return (
          <group position={[0, 0.25, 0]}>
            <mesh castShadow>
              <boxGeometry args={[w, 0.05, d]} />
              <meshStandardMaterial color={palette.fabric} roughness={palette.roughness} />
            </mesh>
            <mesh position={[0, 0.25, -d * 0.45]} castShadow>
              <boxGeometry args={[w * 0.9, 0.5, 0.04]} />
              <meshStandardMaterial color={palette.fabric} roughness={palette.roughness} />
            </mesh>
            {[[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].map(([x, z], i) => (
              <mesh key={i} position={[x * w, -0.12, z * d]} castShadow>
                <cylinderGeometry args={[0.02, 0.02, 0.25, 8]} />
                <meshStandardMaterial color={palette.woodDark} />
              </mesh>
            ))}
          </group>
        );

      case 'toilet':
        return renderToilet(w, d, (variant as any) ?? 'modern', palette);

      case 'sink':
        return renderSink(w, d, (variant as any) ?? 'modern', palette);

      case 'shower':
        return renderShower(w, d, (variant as any) ?? 'modern', palette);

      case 'stove':
        return renderStove(w, d, (variant as any) ?? 'modern', palette);

      case 'fridge':
        return renderFridge(w, d, (variant as any) ?? 'modern', palette);

      case 'cabinet-upper':
        return (
          <group position={[0, 1.5, 0]}>
            <mesh castShadow>
              <boxGeometry args={[w, 0.6, d]} />
              <meshStandardMaterial color={palette.wood} roughness={palette.roughness} />
            </mesh>
          </group>
        );

      case 'cabinet-lower':
        return (
          <group position={[0, 0.45, 0]}>
            <mesh castShadow>
              <boxGeometry args={[w, 0.9, d]} />
              <meshStandardMaterial color={palette.wood} roughness={palette.roughness} />
            </mesh>
            <mesh position={[0, 0.47, 0]} castShadow>
              <boxGeometry args={[w + 0.05, 0.04, d + 0.02]} />
              <meshStandardMaterial color="#f5f0eb" roughness={0.2} metalness={0.05} />
            </mesh>
          </group>
        );

      default:
        return (
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[w, 0.5, d]} />
            <meshStandardMaterial color="#888888" />
          </mesh>
        );
    }
  };

  return (
    <group position={[posX, 0, posZ]} rotation={[0, furniture.rotation ?? 0, 0]} onClick={onClick}>
      {isSelected && (
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[w + 0.15, 1.2, d + 0.15]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.2} />
        </mesh>
      )}
      {renderFurniture()}
    </group>
  );
}

/* ---------- Variant renderers ---------- */

function renderBed(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>) {
  if (variant === 'classic') {
    return (
      <group position={[0, 0.3, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.45, d]} />
          <meshStandardMaterial color={p.wood} roughness={p.roughness} metalness={p.metalness} />
        </mesh>
        <mesh position={[0, 0.28, 0]} castShadow>
          <boxGeometry args={[w * 0.95, 0.22, d * 0.95]} />
          <meshStandardMaterial color={p.fabric} roughness={0.9} />
        </mesh>
        {/* Carved tall headboard */}
        <mesh position={[0, 0.85, -d * 0.5]} castShadow>
          <boxGeometry args={[w * 1.02, 1.3, 0.12]} />
          <meshStandardMaterial color={p.woodDark} roughness={0.6} metalness={0.05} />
        </mesh>
        <mesh position={[0, 1.45, -d * 0.5]} castShadow>
          <boxGeometry args={[w * 1.05, 0.1, 0.14]} />
          <meshStandardMaterial color={p.wood} roughness={0.5} metalness={0.1} />
        </mesh>
        {/* Pillows */}
        {[-1, 1].map((s, i) => (
          <mesh key={i} position={[s * w * 0.22, 0.42, -d * 0.32]} castShadow>
            <boxGeometry args={[w * 0.28, 0.12, d * 0.22]} />
            <meshStandardMaterial color={p.fabricAccent} roughness={0.95} />
          </mesh>
        ))}
        {/* Wooden feet */}
        {[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z], i) => (
          <mesh key={i} position={[x * w, -0.15, z * d]} castShadow>
            <boxGeometry args={[0.1, 0.3, 0.1]} />
            <meshStandardMaterial color={p.woodDark} />
          </mesh>
        ))}
      </group>
    );
  }
  if (variant === 'luxury') {
    return (
      <group position={[0, 0.35, 0]}>
        {/* Tufted upholstered base */}
        <mesh castShadow>
          <boxGeometry args={[w * 1.05, 0.55, d * 1.02]} />
          <meshStandardMaterial color={p.fabric} roughness={p.roughness} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.32, 0]} castShadow>
          <boxGeometry args={[w * 0.97, 0.2, d * 0.95]} />
          <meshStandardMaterial color={p.fabricAccent} roughness={0.85} metalness={0.08} />
        </mesh>
        {/* Tall tufted headboard */}
        <mesh position={[0, 1.05, -d * 0.5]} castShadow>
          <boxGeometry args={[w * 1.1, 1.7, 0.18]} />
          <meshStandardMaterial color={p.fabric} roughness={p.roughness} metalness={0.12} />
        </mesh>
        {/* Gold trim */}
        <mesh position={[0, 1.92, -d * 0.5]} castShadow>
          <boxGeometry args={[w * 1.12, 0.06, 0.2]} />
          <meshStandardMaterial color={p.metal} metalness={0.9} roughness={0.15} />
        </mesh>
        {/* Pillows row */}
        {[-1, 0, 1].map((s, i) => (
          <mesh key={i} position={[s * w * 0.28, 0.5, -d * 0.32]} castShadow>
            <boxGeometry args={[w * 0.26, 0.14, d * 0.22]} />
            <meshStandardMaterial color="#f5efe2" roughness={0.95} />
          </mesh>
        ))}
        <mesh position={[0, 0.45, d * 0.18]} castShadow>
          <boxGeometry args={[w * 0.95, 0.06, d * 0.32]} />
          <meshStandardMaterial color={p.fabricAccent} roughness={0.8} />
        </mesh>
      </group>
    );
  }
  // modern (default)
  return (
    <group position={[0, 0.3, 0]}>
      <mesh castShadow>
        <boxGeometry args={[w, 0.4, d]} />
        <meshStandardMaterial color={p.woodDark} roughness={p.roughness} metalness={p.metalness} />
      </mesh>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[w * 0.95, 0.2, d * 0.95]} />
        <meshStandardMaterial color={p.fabric} roughness={0.9} />
      </mesh>
      {[-1, 1].map((s, i) => (
        <mesh key={i} position={[s * w * 0.22, 0.4, -d * 0.35]} castShadow>
          <boxGeometry args={[w * 0.25, 0.12, d * 0.2]} />
          <meshStandardMaterial color={p.fabricAccent} roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 0.55, -d * 0.48]} castShadow>
        <boxGeometry args={[w, 0.65, 0.08]} />
        <meshStandardMaterial color={p.wood} roughness={0.55} metalness={p.metalness} />
      </mesh>
    </group>
  );
}

function renderSofa(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>) {
  const seat = (
    <mesh castShadow>
      <boxGeometry args={[w, 0.4, d]} />
      <meshStandardMaterial color={p.fabric} roughness={p.roughness} metalness={p.metalness} />
    </mesh>
  );
  if (variant === 'l-shape') {
    // Main long seat + perpendicular extension along +x rear
    return (
      <group position={[0, 0.25, 0]}>
        {/* main seat */}
        <mesh castShadow>
          <boxGeometry args={[w, 0.4, d * 0.6]} />
          <meshStandardMaterial color={p.fabric} roughness={p.roughness} metalness={p.metalness} />
        </mesh>
        {/* L extension */}
        <mesh position={[w * 0.3, 0, d * 0.3]} castShadow>
          <boxGeometry args={[w * 0.4, 0.4, d * 0.4]} />
          <meshStandardMaterial color={p.fabric} roughness={p.roughness} metalness={p.metalness} />
        </mesh>
        {/* Backrest along main */}
        <mesh position={[0, 0.4, -d * 0.28]} castShadow>
          <boxGeometry args={[w, 0.55, d * 0.12]} />
          <meshStandardMaterial color={p.fabricAccent} roughness={0.9} />
        </mesh>
        {/* Back along extension */}
        <mesh position={[w * 0.45, 0.4, d * 0.3]} castShadow>
          <boxGeometry args={[w * 0.1, 0.55, d * 0.4]} />
          <meshStandardMaterial color={p.fabricAccent} roughness={0.9} />
        </mesh>
        {/* Cushions */}
        {[-0.3, 0, 0.3].map((s, i) => (
          <mesh key={i} position={[s * w, 0.25, 0]} castShadow>
            <boxGeometry args={[w * 0.28, 0.12, d * 0.5]} />
            <meshStandardMaterial color={p.fabricAccent} roughness={0.92} />
          </mesh>
        ))}
      </group>
    );
  }
  if (variant === '2-seat') {
    return (
      <group position={[0, 0.25, 0]}>
        {seat}
        {[-0.22, 0.22].map((s, i) => (
          <mesh key={i} position={[s * w, 0.25, 0]} castShadow>
            <boxGeometry args={[w * 0.4, 0.12, d * 0.8]} />
            <meshStandardMaterial color={p.fabricAccent} roughness={0.92} />
          </mesh>
        ))}
        <mesh position={[0, 0.4, -d * 0.4]} castShadow>
          <boxGeometry args={[w, 0.55, d * 0.18]} />
          <meshStandardMaterial color={p.fabric} roughness={p.roughness} metalness={p.metalness} />
        </mesh>
      </group>
    );
  }
  if (variant === 'classic') {
    // Rolled arms, skirted base, button-tufted look
    return (
      <group position={[0, 0.3, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.5, d]} />
          <meshStandardMaterial color={p.fabric} roughness={0.85} metalness={0.05} />
        </mesh>
        {/* Rolled arms */}
        {[-0.5, 0.5].map((s, i) => (
          <mesh key={i} position={[s * w, 0.2, 0]} rotation={[0, 0, s > 0 ? -Math.PI / 12 : Math.PI / 12]} castShadow>
            <cylinderGeometry args={[0.15, 0.18, d * 0.95, 16]} />
            <meshStandardMaterial color={p.fabricAccent} roughness={0.9} />
          </mesh>
        ))}
        {/* Tall tufted back */}
        <mesh position={[0, 0.55, -d * 0.4]} castShadow>
          <boxGeometry args={[w * 0.95, 0.85, d * 0.18]} />
          <meshStandardMaterial color={p.fabric} roughness={0.85} />
        </mesh>
        {/* Wooden feet */}
        {[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z], i) => (
          <mesh key={i} position={[x * w, -0.2, z * d]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 0.2, 8]} />
            <meshStandardMaterial color={p.woodDark} roughness={0.6} />
          </mesh>
        ))}
      </group>
    );
  }
  // 3-seat default
  return (
    <group position={[0, 0.25, 0]}>
      {seat}
      {[-0.3, 0, 0.3].map((s, i) => (
        <mesh key={i} position={[s * w, 0.25, 0]} castShadow>
          <boxGeometry args={[w * 0.28, 0.12, d * 0.8]} />
          <meshStandardMaterial color={p.fabricAccent} roughness={0.92} />
        </mesh>
      ))}
      <mesh position={[0, 0.4, -d * 0.4]} castShadow>
        <boxGeometry args={[w, 0.6, d * 0.2]} />
        <meshStandardMaterial color={p.fabric} roughness={p.roughness} metalness={p.metalness} />
      </mesh>
      {[-0.5, 0.5].map((s, i) => (
        <mesh key={i} position={[s * w * 0.95, 0.15, 0]} castShadow>
          <boxGeometry args={[w * 0.1, 0.4, d]} />
          <meshStandardMaterial color={p.woodDark} roughness={p.roughness} />
        </mesh>
      ))}
    </group>
  );
}

function renderTable(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>, height: 'low' | 'high') {
  const yBase = height === 'low' ? 0.25 : 0.4;
  const legLen = height === 'low' ? 0.25 : 0.4;

  if (variant === 'round') {
    const radius = Math.min(w, d) / 2;
    return (
      <group position={[0, yBase, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[radius, radius, 0.06, 32]} />
          <meshStandardMaterial color={p.wood} roughness={p.roughness} metalness={p.metalness} />
        </mesh>
        <mesh position={[0, -legLen / 2 - 0.03, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.14, legLen, 16]} />
          <meshStandardMaterial color={p.woodDark} />
        </mesh>
        <mesh position={[0, -legLen - 0.05, 0]} castShadow>
          <cylinderGeometry args={[radius * 0.4, radius * 0.4, 0.04, 24]} />
          <meshStandardMaterial color={p.metal} metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
    );
  }
  if (variant === 'coffee') {
    return (
      <group position={[0, yBase, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.05, d]} />
          <meshStandardMaterial color={p.woodDark} roughness={0.3} metalness={p.metalness + 0.1} />
        </mesh>
        {[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([x, z], i) => (
          <mesh key={i} position={[x * w, -0.12, z * d]} castShadow>
            <cylinderGeometry args={[0.025, 0.025, 0.25, 8]} />
            <meshStandardMaterial color={p.metal} metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
      </group>
    );
  }
  // dining (default rectangular)
  return (
    <group position={[0, yBase, 0]}>
      <mesh castShadow>
        <boxGeometry args={[w, 0.06, d]} />
        <meshStandardMaterial color={p.wood} roughness={p.roughness} metalness={p.metalness} />
      </mesh>
      {[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z], i) => (
        <mesh key={i} position={[x * w, -legLen / 2 - 0.03, z * d]} castShadow>
          <boxGeometry args={[0.08, legLen, 0.08]} />
          <meshStandardMaterial color={p.woodDark} />
        </mesh>
      ))}
    </group>
  );
}

// Helper for type inference of palette param
function getPalette(theme: Theme) {
  return THEME_PALETTES[theme];
}

/* ---------- Fixture variant renderers (kitchen + bathroom) ---------- */

function renderStove(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>) {
  if (variant === 'classic') {
    return (
      <group position={[0, 0.45, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.9, d]} />
          <meshStandardMaterial color={p.wood} roughness={0.7} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[w, 0.06, d]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.4} metalness={0.5} />
        </mesh>
        {[-0.25, 0, 0.25].map((s, i) => (
          <mesh key={i} position={[s * w, -0.3, d * 0.45]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 0.04, 16]} />
            <meshStandardMaterial color={p.metal} metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
      </group>
    );
  }
  if (variant === 'luxury') {
    return (
      <group position={[0, 0.45, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.95, d]} />
          <meshStandardMaterial color="#1f1f1f" roughness={0.25} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.52, 0]} castShadow>
          <boxGeometry args={[w * 1.02, 0.05, d * 1.02]} />
          <meshStandardMaterial color={p.metal} metalness={0.95} roughness={0.15} />
        </mesh>
        {[[-0.3, 0.25], [-0.1, 0.25], [0.1, 0.25], [0.3, 0.25], [-0.3, -0.25], [0.3, -0.25]].map(([x, z], i) => (
          <mesh key={i} position={[x * w, 0.06, z * d]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.02, 16]} />
            <meshStandardMaterial color="#0a0a0a" metalness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, -0.25, d * 0.48]} castShadow>
          <boxGeometry args={[w * 0.9, 0.4, 0.04]} />
          <meshStandardMaterial color={p.metal} metalness={0.85} roughness={0.2} />
        </mesh>
      </group>
    );
  }
  // modern
  return (
    <group position={[0, 0.45, 0]}>
      <mesh castShadow>
        <boxGeometry args={[w, 0.1, d]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.3} metalness={0.6} />
      </mesh>
      {[[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]].map(([x, z], i) => (
        <mesh key={i} position={[x * w, 0.06, z * d]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.02, 16]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
      ))}
    </group>
  );
}

function renderFridge(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>) {
  if (variant === 'classic') {
    return (
      <group position={[0, 0.9, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 1.8, d]} />
          <meshStandardMaterial color="#ececec" roughness={0.4} metalness={0.15} />
        </mesh>
        {/* Top freezer divider */}
        <mesh position={[0, 0.5, d * 0.51]} castShadow>
          <boxGeometry args={[w, 0.04, 0.01]} />
          <meshStandardMaterial color="#999" />
        </mesh>
        <mesh position={[w * 0.42, 0.7, d * 0.52]} castShadow>
          <boxGeometry args={[0.04, 0.18, 0.02]} />
          <meshStandardMaterial color={p.metal} metalness={0.8} />
        </mesh>
        <mesh position={[w * 0.42, -0.25, d * 0.52]} castShadow>
          <boxGeometry args={[0.04, 0.3, 0.02]} />
          <meshStandardMaterial color={p.metal} metalness={0.8} />
        </mesh>
      </group>
    );
  }
  if (variant === 'luxury') {
    // French door
    return (
      <group position={[0, 0.95, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 1.9, d]} />
          <meshStandardMaterial color="#2c2c2c" roughness={0.2} metalness={0.75} />
        </mesh>
        {/* split french doors */}
        <mesh position={[0, 0.3, d * 0.51]} castShadow>
          <boxGeometry args={[0.02, 1.2, 0.01]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        {[-0.25, 0.25].map((s, i) => (
          <mesh key={i} position={[s * w, 0.4, d * 0.52]} castShadow>
            <boxGeometry args={[0.04, 0.55, 0.03]} />
            <meshStandardMaterial color={p.metal} metalness={0.95} roughness={0.1} />
          </mesh>
        ))}
        {/* bottom freezer drawer */}
        <mesh position={[0, -0.55, d * 0.51]} castShadow>
          <boxGeometry args={[w, 0.04, 0.01]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[0, -0.75, d * 0.52]} castShadow>
          <boxGeometry args={[w * 0.4, 0.04, 0.03]} />
          <meshStandardMaterial color={p.metal} metalness={0.95} />
        </mesh>
      </group>
    );
  }
  // modern
  return (
    <group position={[0, 0.9, 0]}>
      <mesh castShadow>
        <boxGeometry args={[w, 1.8, d]} />
        <meshStandardMaterial color="#d8d8d8" roughness={0.25} metalness={0.3} />
      </mesh>
      <mesh position={[w * 0.42, 0, d * 0.52]} castShadow>
        <boxGeometry args={[0.03, 0.6, 0.02]} />
        <meshStandardMaterial color={p.metal} metalness={0.8} />
      </mesh>
    </group>
  );
}

function renderToilet(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>) {
  if (variant === 'luxury') {
    return (
      <group position={[0, 0.25, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w * 0.85, 0.4, d * 0.7]} />
          <meshStandardMaterial color="#ffffff" roughness={0.1} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.05, d * 0.1]} castShadow>
          <boxGeometry args={[w * 0.7, 0.06, d * 0.55]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.35, -d * 0.25]} castShadow>
          <boxGeometry args={[w * 0.8, 0.5, d * 0.18]} />
          <meshStandardMaterial color="#ffffff" roughness={0.15} metalness={0.2} />
        </mesh>
        <mesh position={[w * 0.3, 0.5, -d * 0.2]} castShadow>
          <boxGeometry args={[w * 0.18, 0.06, 0.06]} />
          <meshStandardMaterial color={p.metal} metalness={0.95} roughness={0.1} />
        </mesh>
      </group>
    );
  }
  if (variant === 'classic') {
    return (
      <group position={[0, 0.25, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w * 0.75, 0.4, d * 0.65]} />
          <meshStandardMaterial color="#fafafa" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.55, -d * 0.2]} castShadow>
          <boxGeometry args={[w * 0.7, 0.7, d * 0.12]} />
          <meshStandardMaterial color="#fafafa" roughness={0.3} />
        </mesh>
        {/* chain pull */}
        <mesh position={[0, 0.95, -d * 0.13]} castShadow>
          <cylinderGeometry args={[0.01, 0.01, 0.3, 8]} />
          <meshStandardMaterial color={p.metal} metalness={0.7} />
        </mesh>
      </group>
    );
  }
  // modern
  return (
    <group position={[0, 0.25, 0]}>
      <mesh castShadow>
        <boxGeometry args={[w * 0.8, 0.4, d * 0.6]} />
        <meshStandardMaterial color="#f5f5f5" roughness={0.2} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.3, -d * 0.2]} castShadow>
        <boxGeometry args={[w * 0.7, 0.4, d * 0.1]} />
        <meshStandardMaterial color="#f5f5f5" roughness={0.2} metalness={0.05} />
      </mesh>
    </group>
  );
}

function renderSink(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>) {
  if (variant === 'classic') {
    // pedestal sink
    return (
      <group position={[0, 0.45, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.1, d]} />
          <meshStandardMaterial color="#fafafa" roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.35, 0]} castShadow>
          <cylinderGeometry args={[w * 0.18, w * 0.25, 0.7, 16]} />
          <meshStandardMaterial color="#fafafa" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.12, -d * 0.3]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.2, 8]} />
          <meshStandardMaterial color={p.metal} metalness={0.9} />
        </mesh>
      </group>
    );
  }
  if (variant === 'luxury') {
    // wide vanity with vessel bowl
    return (
      <group position={[0, 0.45, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.12, d]} />
          <meshStandardMaterial color={p.wood} roughness={0.5} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[Math.min(w, d) * 0.28, Math.min(w, d) * 0.28, 0.18, 24]} />
          <meshStandardMaterial color="#ffffff" roughness={0.15} metalness={0.2} />
        </mesh>
        <mesh position={[0, -0.4, 0]} castShadow>
          <boxGeometry args={[w, 0.7, d]} />
          <meshStandardMaterial color={p.woodDark} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.35, -d * 0.3]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.3, 12]} />
          <meshStandardMaterial color={p.metal} metalness={0.95} roughness={0.1} />
        </mesh>
      </group>
    );
  }
  // modern (default)
  return (
    <group position={[0, 0.45, 0]}>
      <mesh castShadow>
        <boxGeometry args={[w, 0.08, d]} />
        <meshStandardMaterial color="#e8e8e8" roughness={0.15} metalness={0.1} />
      </mesh>
      <mesh position={[0, -0.03, 0]} castShadow>
        <boxGeometry args={[w * 0.7, 0.06, d * 0.7]} />
        <meshStandardMaterial color="#d0d0d0" roughness={0.1} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.1, -d * 0.35]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.15, 8]} />
        <meshStandardMaterial color={p.metal} metalness={0.8} roughness={0.2} />
      </mesh>
    </group>
  );
}

function renderShower(w: number, d: number, variant: string, p: ReturnType<typeof getPalette>) {
  if (variant === 'classic') {
    // Tub + curtain
    return (
      <group position={[0, 0.3, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, 0.5, d]} />
          <meshStandardMaterial color="#fafafa" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.05, 0]} castShadow>
          <boxGeometry args={[w * 0.85, 0.3, d * 0.85]} />
          <meshStandardMaterial color="#cfd8dc" roughness={0.2} />
        </mesh>
        <mesh position={[0, 1.5, -d * 0.48]} castShadow>
          <boxGeometry args={[w, 0.04, 0.04]} />
          <meshStandardMaterial color={p.metal} metalness={0.7} />
        </mesh>
      </group>
    );
  }
  if (variant === 'luxury') {
    // glass enclosure + rain head
    return (
      <group position={[0, 0.01, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[w, 0.08, d]} />
          <meshStandardMaterial color="#222" roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[-w * 0.48, 1.1, 0]} castShadow>
          <boxGeometry args={[0.03, 2.2, d]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.25} roughness={0.05} metalness={0.1} />
        </mesh>
        <mesh position={[w * 0.48, 1.1, 0]} castShadow>
          <boxGeometry args={[0.03, 2.2, d]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.25} roughness={0.05} metalness={0.1} />
        </mesh>
        <mesh position={[0, 1.1, -d * 0.48]} castShadow>
          <boxGeometry args={[w, 2.2, 0.03]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.25} roughness={0.05} metalness={0.1} />
        </mesh>
        {/* rain head */}
        <mesh position={[0, 2.1, 0]} castShadow>
          <cylinderGeometry args={[Math.min(w, d) * 0.3, Math.min(w, d) * 0.3, 0.04, 24]} />
          <meshStandardMaterial color={p.metal} metalness={0.95} roughness={0.12} />
        </mesh>
        <mesh position={[0, 1.7, -d * 0.45]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.4, 8]} />
          <meshStandardMaterial color={p.metal} metalness={0.95} roughness={0.12} />
        </mesh>
      </group>
    );
  }
  // modern
  return (
    <group position={[0, 0.01, 0]}>
      <mesh receiveShadow>
        <boxGeometry args={[w, 0.1, d]} />
        <meshStandardMaterial color="#e0e0e0" roughness={0.3} />
      </mesh>
      <mesh position={[-w * 0.48, 1, 0]} castShadow>
        <boxGeometry args={[0.02, 2, d]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.3} roughness={0.1} />
      </mesh>
      <mesh position={[0, 1, -d * 0.48]} castShadow>
        <boxGeometry args={[w, 2, 0.02]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.3} roughness={0.1} />
      </mesh>
    </group>
  );
}
