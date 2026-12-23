import { Descriptions } from 'antd';
import { formatCurrency } from '@/helpers';
import { HiOutlinePhoto } from 'react-icons/hi2';
export const ExpandedRowRender = ({ record }) => {
  const groupNameMapping = {
    specifications: 'Thông số kỹ thuật',
    connectivity: 'Kết nối',
    'camera.front': 'Camera trước',
    'camera.rear': 'Camera sau',
  };

  const getAttributeValue = (key) => {
    const value = record.attributes?.[key];

    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
    return null;
  };

  const createFieldGroups = () => {
    const fieldGroups = {};

    if (
      !record.category?.configFields?.extraFields ||
      !Array.isArray(record.category?.configFields.extraFields)
    ) {
      return fieldGroups;
    }

    record.category.configFields.extraFields.forEach((field) => {
      const groupKey = field.group;
      const groupName = groupNameMapping[groupKey] || groupKey;

      if (!fieldGroups[groupName]) {
        fieldGroups[groupName] = {
          fields: [],
        };
      }

      const fieldConfig = {
        key: field.name,
        label: field.label,
        type: field.type,
      };

      fieldGroups[groupName].fields.push(fieldConfig);
    });

    return fieldGroups;
  };

  // Hàm render giá trị dựa trên type
  const renderFieldValue = (field, value) => {
    switch (field.type) {
      case 'checkbox':
        return value ? 'Có' : 'Không';

      case 'text':
      default:
        if (Array.isArray(value)) {
          return value.join(', ');
        }
        return value || 'Đang cập nhật';
    }
  };

  // Hàm render một nhóm fields
  const renderFieldGroup = (groupName, groupConfig) => {
    const groupData = [];

    groupConfig.fields.forEach((field) => {
      const value = getAttributeValue(field.key);

      if (value !== null && value !== undefined) {
        const displayValue = renderFieldValue(field, value);

        groupData.push({
          label: field.label,
          value: displayValue,
          key: field.key,
        });
      }
    });

    // Chỉ render nhóm nếu có dữ liệu
    if (groupData.length === 0) {
      return null;
    }

    return (
      <Descriptions
        key={groupName}
        title={groupName}
        size="small"
        bordered
        column={1}
        style={{ marginBottom: 10 }}
      >
        {groupData.map((item) => (
          <Descriptions.Item key={item.key} label={item.label}>
            {item.value}
          </Descriptions.Item>
        ))}
      </Descriptions>
    );
  };

  // Hàm render các field chưa được sử dụng
  const renderExtraFields = () => {
    const fieldGroups = createFieldGroups();
    const usedKeys = new Set();

    // Collect all keys đã sử dụng
    Object.values(fieldGroups).forEach((group) => {
      group.fields.forEach((field) => {
        usedKeys.add(field.key);
      });
    });

    const extraFields = [];

    // Duyệt qua tất cả attributes để tìm các trường chưa sử dụng
    if (record.attributes) {
      Object.entries(record.attributes).forEach(([key, value]) => {
        if (
          !usedKeys.has(key) &&
          value !== null &&
          value !== undefined &&
          value !== ''
        ) {
          // Tạo label từ key
          const label = key
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, (str) => str.toUpperCase());

          let displayValue = value;
          if (Array.isArray(value)) {
            displayValue = value.join(', ');
          } else if (typeof value === 'boolean') {
            displayValue = value ? 'Có' : 'Không';
          }

          extraFields.push({
            label: label,
            value: displayValue,
            key: key,
          });
        }
      });
    }

    if (extraFields.length > 0) {
      return (
        <Descriptions title="Thông tin khác" size="small" bordered column={2}>
          {extraFields.map((item) => (
            <Descriptions.Item key={item.key} label={item.label}>
              <span>{item.value}</span>
            </Descriptions.Item>
          ))}
        </Descriptions>
      );
    }
    return null;
  };

  // Tạo fieldGroups từ category config
  const fieldGroups = createFieldGroups();

  return (
    <div className="bg-white border border-[#e5e7eb] rounded-lg p-14 flex flex-col gap-14">
      {record.variants?.length > 0 && (
        <div>
          <div className="text-[13px] font-semibold text-[#111827] mb-10">
            Danh sách phiên bản ({record.variants.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {record.variants.map((variant, index) => {
              const thumb = variant.color?.[0]?.images?.[0];
              return (
                <div
                  key={variant._id || index}
                  className="bg-white border border-[#eaecf0] rounded-lg p-12 flex items-start gap-12"
                >
                  <div className="adm-thumb" style={{ width: 64, height: 64 }}>
                    {thumb ? (
                      <img src={thumb} alt={variant.name} />
                    ) : (
                      <HiOutlinePhoto size={18} className="text-[#cbd5e1]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-8">
                      <span className="text-[13.5px] font-semibold text-[#111827] truncate">
                        {variant.name}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#cb1c22] tabular-nums whitespace-nowrap">
                        {formatCurrency(variant.price || 0)}₫
                      </span>
                    </div>
                    {(variant.memory?.ram || variant.memory?.storage) && (
                      <div className="text-[12px] text-[#64748b]">
                        {[
                          variant.memory?.ram && `RAM ${variant.memory.ram}`,
                          variant.memory?.storage &&
                            `Bộ nhớ ${variant.memory.storage}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                    {variant.color?.length > 0 && (
                      <div className="flex items-center gap-6 flex-wrap mt-2">
                        {variant.color.map((color, cIdx) => (
                          <span key={color.id || cIdx} className="adm-chip">
                            {color.colorHex && (
                              <span
                                className="w-10 h-10 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: color.colorHex }}
                              />
                            )}
                            {color.colorName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {Object.entries(fieldGroups).map(([groupName, groupConfig]) =>
        renderFieldGroup(groupName, groupConfig),
      )}

      {renderExtraFields()}

      {record.connectivity?.ports && record.connectivity.ports.length > 0 && (
        <Descriptions title="Cổng kết nối" size="small" bordered column={1}>
          <Descriptions.Item label="Cổng kết nối" span={1}>
            <div className="flex items-center gap-6 flex-wrap">
              {record.connectivity.ports.map((port, index) => (
                <span key={index} className="adm-chip">
                  {port}
                </span>
              ))}
            </div>
          </Descriptions.Item>
        </Descriptions>
      )}
    </div>
  );
};
