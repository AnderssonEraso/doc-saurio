export interface AvatarOption {
  id: string;
  label: string;
  /** Ruta relativa al <base href> (archivos en /public/avatars) */
  url: string;
}

export interface AvatarCategory {
  title: string;
  avatars: AvatarOption[];
}

const a = (id: string, label: string): AvatarOption => ({ id, label, url: `avatars/${id}.svg` });

export const AVATAR_CATEGORIES: AvatarCategory[] = [
  {
    title: 'Los DocSaurios',
    avatars: [
      a('dino-doctor', 'DocSaurio Doctor'),
      a('dino-cirujano', 'DocSaurio Cirujano'),
      a('dino-enfermera', 'DocSaurio Enfermera'),
      a('dino-cientifico', 'DocSaurio Científico'),
    ],
  },
  {
    title: 'Instrumental clínico',
    avatars: [
      a('estetoscopio', 'Estetoscopio'),
      a('jeringa', 'Jeringa'),
      a('pildora', 'Píldora'),
      a('termometro', 'Termómetro'),
      a('curita', 'Curita'),
      a('microscopio', 'Microscopio'),
      a('matraz', 'Laboratorio'),
    ],
  },
  {
    title: 'Cuerpo y especialidades',
    avatars: [
      a('cruz-medica', 'Cruz médica'),
      a('corazon', 'Cardiología'),
      a('cerebro', 'Neurología'),
      a('pulmones', 'Neumología'),
      a('ojo', 'Oftalmología'),
      a('diente', 'Odontología'),
      a('hueso', 'Traumatología'),
      a('adn', 'Genética'),
    ],
  },
];
