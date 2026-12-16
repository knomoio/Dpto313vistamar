import {
  House,
  Building2,
  Droplets,
  Zap,
  Flame,
  ShoppingCart,
  Car,
  PawPrint,
  HeartPulse,
  Ticket,
  Ellipsis,
  Tag,
  Wifi,
  Smartphone,
  Utensils,
  Coffee,
  BookOpen,
  Gift,
  Shirt,
  Plane,
  Bus,
  Wrench,
  Gamepad2,
  Music,
  Tv,
  Wallet,
  Heart,
  Leaf,
  Bike,
  Baby,
  type LucideIcon,
} from 'lucide-react'
import type { CustomCategory } from './finance'

const icons: Record<string, [LucideIcon, string, string]> = {
  house: [House, 'violet', 'Casa'],
  building: [Building2, 'blue', 'Edificio'],
  water: [Droplets, 'blue', 'Agua'],
  zap: [Zap, 'amber', 'Electricidad'],
  flame: [Flame, 'rose', 'Gas'],
  cart: [ShoppingCart, 'green', 'Compras'],
  car: [Car, 'sky', 'Auto'],
  paw: [PawPrint, 'rose', 'Mascotas'],
  health: [HeartPulse, 'rose', 'Salud'],
  ticket: [Ticket, 'amber', 'Entradas'],
  dots: [Ellipsis, 'blue', 'Otros'],
  tag: [Tag, 'violet', 'Etiqueta'],
  wifi: [Wifi, 'sky', 'Internet'],
  phone: [Smartphone, 'blue', 'Celular'],
  food: [Utensils, 'amber', 'Comida'],
  coffee: [Coffee, 'amber', 'Café'],
  book: [BookOpen, 'blue', 'Estudios'],
  gift: [Gift, 'rose', 'Regalos'],
  shirt: [Shirt, 'violet', 'Ropa'],
  plane: [Plane, 'sky', 'Viajes'],
  bus: [Bus, 'green', 'Bus'],
  tools: [Wrench, 'blue', 'Reparaciones'],
  game: [Gamepad2, 'violet', 'Juegos'],
  music: [Music, 'rose', 'Música'],
  tv: [Tv, 'sky', 'Televisión'],
  wallet: [Wallet, 'green', 'Billetera'],
  heart: [Heart, 'rose', 'Corazón'],
  leaf: [Leaf, 'green', 'Planta'],
  bike: [Bike, 'sky', 'Bicicleta'],
  baby: [Baby, 'amber', 'Bebé'],
}
const defaults = new Map(
  Object.entries({
    Arriendo: 'house',
    'Gastos comunes': 'building',
    Servicios: 'building',
    Agua: 'water',
    Luz: 'zap',
    Gas: 'flame',
    Supermercado: 'cart',
    Transporte: 'car',
    Mascotas: 'paw',
    Salud: 'health',
    Ocio: 'ticket',
    Otros: 'dots',
  }),
)
export function iconKey(c: CustomCategory) {
  return c.icon && Object.hasOwn(icons, c.icon) ? c.icon : (defaults.get(c.name) ?? 'tag')
}
export function categoryIcon(c: CustomCategory): [LucideIcon, string] {
  const [Icon, color] = icons[iconKey(c)]
  return [Icon, color]
}
export function CategoryBadge({ category }: { category: CustomCategory }) {
  const [Icon, color, title] = icons[iconKey(category)]
  return (
    <span className={'badge ' + color} title={title}>
      <Icon size={19} />
    </span>
  )
}
export function IconPicker({ value, change }: { value: string; change: (icon: string) => void }) {
  return (
    <fieldset className="iconPicker">
      <legend>Ícono · {icons[value][2]}</legend>
      {Object.entries(icons).map(([key, [Icon, color, label]]) => (
        <button
          key={key}
          type="button"
          className={color}
          aria-pressed={key === value}
          aria-label={label}
          title={label}
          onClick={() => change(key)}
        >
          <Icon size={19} />
        </button>
      ))}
    </fieldset>
  )
}
