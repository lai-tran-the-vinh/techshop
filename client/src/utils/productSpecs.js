export const SPEC_GROUP_LABELS = {
  specifications: 'Thông số kỹ thuật',
  connectivity: 'Kết nối',
  'camera.front': 'Camera trước',
  'camera.rear': 'Camera sau',
};

const formatValue = (value, type) => {
  if (type === 'checkbox' || typeof value === 'boolean') {
    return value ? 'Có' : 'Không';
  }
  if (Array.isArray(value)) {
    return value.filter(Boolean).join(', ');
  }
  return String(value);
};

export const extractProductSpecSections = (product) => {
  const attributes = product?.attributes || {};
  const extraFieldsConfig = product?.category?.configFields?.extraFields;

  const groupedFields = {};
  if (Array.isArray(extraFieldsConfig)) {
    extraFieldsConfig.forEach((field) => {
      const groupName = SPEC_GROUP_LABELS[field.group] || field.group || 'Thông số khác';
      if (!groupedFields[groupName]) {
        groupedFields[groupName] = [];
      }
      groupedFields[groupName].push(field);
    });
  }

  const sections = [];
  const usedKeys = new Set();

  Object.entries(groupedFields).forEach(([title, fields]) => {
    const rows = [];
    fields.forEach((field) => {
      usedKeys.add(field.name);
      const raw = attributes[field.name];
      if (raw !== undefined && raw !== null && raw !== '') {
        rows.push({
          key: field.name,
          label: field.label,
          value: formatValue(raw, field.type),
        });
      }
    });
    if (rows.length > 0) {
      sections.push({ title, rows });
    }
  });

  const extraRows = [];
  Object.entries(attributes).forEach(([key, raw]) => {
    if (
      !usedKeys.has(key) &&
      raw !== undefined &&
      raw !== null &&
      raw !== ''
    ) {
      const label = key
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (str) => str.toUpperCase());
      extraRows.push({
        key,
        label,
        value: formatValue(raw),
      });
    }
  });

  if (extraRows.length > 0) {
    sections.push({ title: 'Thông tin khác', rows: extraRows });
  }

  if (
    Array.isArray(product?.connectivity?.ports) &&
    product.connectivity.ports.length > 0
  ) {
    const existingConn = sections.find((s) => s.title === 'Kết nối');
    const portRow = {
      key: 'connectivity_ports',
      label: 'Cổng kết nối',
      value: product.connectivity.ports.join(', '),
    };
    if (existingConn) {
      existingConn.rows.push(portRow);
    } else {
      sections.push({ title: 'Kết nối', rows: [portRow] });
    }
  }

  return sections;
};
