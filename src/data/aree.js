// Appezzamenti fuori dal piano delle aiuole (Fase 5): disegnati sulla Mappa,
// si possono scegliere anche nel Registro.
export const AREAS = {
  field: 'Campo',
  orchard: 'Frutteto',
  vineyard: 'Vigneto',
  meadow: 'Prato',
  wood: 'Bosco',
};
export const areaLabel = f => `${AREAS[f.kind] || ''}${f.name ? ' · ' + f.name : ''}${f.props?.crop ? ' (' + f.props.crop + ')' : ''}`;
// Elementi della mappa che compaiono nel Registro
export const loggable = features => features.filter(f => AREAS[f.kind]).sort((a, b) => areaLabel(a).localeCompare(areaLabel(b)));
