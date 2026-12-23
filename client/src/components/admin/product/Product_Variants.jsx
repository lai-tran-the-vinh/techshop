import React, { useEffect, useState } from 'react';
import {
  AutoComplete,
  Button,
  Input,
  Upload,
  Row,
  Col,
  Form,
  Image,
  InputNumber,
  ColorPicker,
} from 'antd';
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineArrowUpTray,
  HiOutlineEye,
} from 'react-icons/hi2';
import Dragger from 'antd/es/upload/Dragger';
import { useAppContext } from '@/contexts';

function Variants({ product, setProduct, form, setImagesToDelete }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const { message } = useAppContext();

  const ramOptions = ['4 GB', '6 GB', '8 GB', '12 GB', '16 GB', '32 GB'].map(
    (v) => ({ value: v }),
  );
  const storageOptions = [
    '32 GB',
    '64 GB',
    '128 GB',
    '256 GB',
    '512 GB',
    '1 TB',
    '2 TB',
  ].map((v) => ({ value: v }));

  useEffect(() => {
    if (product && product.variants && product.variants.length > 0) {
      form?.setFieldsValue({ variants: product.variants });
    } else {
      const defaultVariant = {
        name: '',
        price: undefined,
        color: [
          {
            colorName: '',
            colorHex: '#000000',
            images: [],
          },
        ],
        memory: {
          ram: undefined,
          storage: undefined,
        },
      };
      form?.setFieldsValue({ variants: [defaultVariant] });
    }
  }, [product, form]);

  // Handle main variant image (single image according to schema)
  const handleVariantImageChange = ({ fileList }, variantIndex) => {
    const currentVariants = form.getFieldValue('variants') || [];
    const updatedVariants = [...currentVariants];

    // Take only the first image since schema expects single string
    const latestFile = fileList[fileList.length - 1];
    const imageToKeep = latestFile
      ? latestFile.originFileObj
        ? latestFile.originFileObj
        : latestFile.url
      : '';

    updatedVariants[variantIndex] = {
      ...updatedVariants[variantIndex],
    };

    form.setFieldsValue({ variants: updatedVariants });
  };

  // Handle color-specific images
  const handleColorImageChange = ({ fileList }, variantIndex, colorIndex) => {
    const currentVariants = form.getFieldValue('variants') || [];
    const updatedVariants = [...currentVariants];

    const filesToKeep = fileList
      .map((file) => (file.originFileObj ? file.originFileObj : file.url))
      .filter(Boolean);

    // Ensure color array exists
    if (!updatedVariants[variantIndex].color) {
      updatedVariants[variantIndex].color = [];
    }
    if (!updatedVariants[variantIndex].color[colorIndex]) {
      updatedVariants[variantIndex].color[colorIndex] = {
        colorName: '',
        colorHex: '#000000',
        images: [],
      };
    }

    updatedVariants[variantIndex].color[colorIndex].images = filesToKeep;
    form.setFieldsValue({ variants: updatedVariants });
  };

  const handleImageRemove = (file, variantIndex, colorIndex = null) => {
    const currentVariants = form.getFieldValue('variants') || [];
    const updatedVariants = [...currentVariants];

    if (colorIndex !== null) {
      // Handle color image removal (array)
      let currentImages = [
        ...(updatedVariants[variantIndex].color?.[colorIndex]?.images || []),
      ];

      const removedUid = file.uid;
      const imageIndex = currentImages.findIndex((img) => {
        let imgUid = '';
        if (img instanceof File) {
          imgUid = `new-file-${variantIndex}-${colorIndex}-${img.name}-${img.size}-${img.lastModified}`;
        } else if (typeof img === 'string') {
          imgUid = `existing-url-${variantIndex}-${colorIndex}-${img}`;
        }
        return imgUid === removedUid;
      });

      if (imageIndex !== -1) {
        const removedImage = currentImages[imageIndex];
        if (typeof removedImage === 'string') {
          setImagesToDelete((prev) => [...prev, removedImage]);
        }
        currentImages.splice(imageIndex, 1);
        updatedVariants[variantIndex].color[colorIndex].images = currentImages;
      }
    }

    form.setFieldsValue({ variants: updatedVariants });
    return true;
  };

  const getBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
    });

  const handlePreview = async (file) => {
    if (!file.url && file.originFileObj) {
      file.preview = await getBase64(file.originFileObj);
    }
    setPreviewImage(file.url || file.preview);
    setPreviewOpen(true);
  };

  const createFileList = (images, variantIndex, colorIndex = null) => {
    if (colorIndex !== null) {
      // Handle color images (array)
      return (
        images?.map((img, i) => {
          let url = '';
          let uid = '';

          if (img instanceof File) {
            url = URL.createObjectURL(img);
            uid = `new-file-${variantIndex}-${colorIndex}-${img.name}-${img.size}-${img.lastModified}`;
          } else if (typeof img === 'string') {
            url = img;
            uid = `existing-url-${variantIndex}-${colorIndex}-${img}`;
          }

          return {
            uid,
            name: img instanceof File ? img.name : '',
            status: 'done',
            url: url,
            originFileObj: img instanceof File ? img : undefined,
          };
        }) || []
      );
    } else {
      // Handle main image (single string)
      if (!images) return [];

      let url = '';
      let uid = '';

      if (images instanceof File) {
        url = URL.createObjectURL(images);
        uid = `new-file-${variantIndex}-main-${images.name}-${images.size}-${images.lastModified}`;
      } else if (typeof images === 'string' && images) {
        url = images;
        uid = `existing-url-${variantIndex}-main-${images}`;
      } else {
        return [];
      }

      return [
        {
          uid,
          name:
            images instanceof File
              ? images.name
              : images.substring(images.lastIndexOf('/') + 1),
          status: 'done',
          url: url,
          originFileObj: images instanceof File ? images : undefined,
        },
      ];
    }
  };

  // const handleColorPresetChange = (value, variantIndex, colorIndex) => {
  //   const preset = colorPresets.find((p) => p.name === value);
  //   if (preset) {
  //     const currentVariants = form.getFieldValue('variants') || [];
  //     const updatedVariants = [...currentVariants];

  //     if (!updatedVariants[variantIndex].color) {
  //       updatedVariants[variantIndex].color = [];
  //     }
  //     if (!updatedVariants[variantIndex].color[colorIndex]) {
  //       updatedVariants[variantIndex].color[colorIndex] = {
  //         colorName: '',
  //         colorHex: '#000000',
  //         images: [],
  //       };
  //     }
  //     updatedVariants[variantIndex].color[colorIndex].colorName = preset.name;
  //     updatedVariants[variantIndex].color[colorIndex].colorHex = preset.hex;

  //     form.setFieldsValue({ variants: updatedVariants });
  //   }
  // };

  // Handle ColorPicker change
  const handleColorPickerChange = (color, variantIndex, colorIndex) => {
    const currentVariants = form.getFieldValue('variants') || [];
    const updatedVariants = [...currentVariants];

    if (!updatedVariants[variantIndex].color) {
      updatedVariants[variantIndex].color = [];
    }
    if (!updatedVariants[variantIndex].color[colorIndex]) {
      updatedVariants[variantIndex].color[colorIndex] = {
        colorName: '',
        colorHex: '#000000',
        images: [],
      };
    }

    updatedVariants[variantIndex].color[colorIndex].colorHex =
      color.toHexString();
    form.setFieldsValue({ variants: updatedVariants });
  };

  return (
    <div className="flex flex-col gap-14">
      <div className="text-[14.5px] font-semibold text-[#111827]">
        Phiên bản & màu sắc
      </div>

      <Form.List name="variants">
        {(fields, { add, remove }) => (
          <div className="flex flex-col gap-16">
            {fields.map(({ key, name, ...restField }, index) => {
              const variant = form.getFieldValue(['variants', index]) || {};

              return (
                <div key={key} className="adm-sub-box">
                  <div className="adm-sub-box-head">
                    <span className="text-[13.5px] font-semibold text-[#111827]">
                      Biến thể {index + 1}
                    </span>
                    {fields.length > 1 && (
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<HiOutlineTrash size={15} />}
                        onClick={() => remove(name)}
                      >
                        Xóa biến thể
                      </Button>
                    )}
                  </div>

                  <div className="adm-sub-box-body">
                    <Row gutter={[16, 0]}>
                      <Col xs={24} md={12}>
                        <Form.Item
                          {...restField}
                          label="Tên biến thể"
                          name={[name, 'name']}
                          rules={[
                            {
                              required: true,
                              message: 'Vui lòng nhập tên biến thể',
                            },
                          ]}
                        >
                          <Input placeholder="VD: iPhone 16 Pro Max 256GB" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          {...restField}
                          label="Giá bán"
                          name={[name, 'price']}
                          rules={[
                            { required: true, message: 'Vui lòng nhập giá bán' },
                          ]}
                        >
                          <InputNumber
                            placeholder="VD: 24,990,000"
                            style={{ width: '100%' }}
                            addonAfter="₫"
                            formatter={(value) =>
                              `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                            }
                            parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                            min={0}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          {...restField}
                          label="RAM"
                          name={[name, 'memory', 'ram']}
                        >
                          <AutoComplete
                            options={ramOptions}
                            placeholder="Chọn hoặc nhập RAM (VD: 8 GB)"
                            allowClear
                            filterOption={(inputValue, option) =>
                              option.value
                                .toLowerCase()
                                .includes(inputValue.toLowerCase())
                            }
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          {...restField}
                          label="Bộ nhớ trong"
                          name={[name, 'memory', 'storage']}
                        >
                          <AutoComplete
                            options={storageOptions}
                            placeholder="Chọn hoặc nhập bộ nhớ (VD: 256 GB)"
                            allowClear
                            filterOption={(inputValue, option) =>
                              option.value
                                .toLowerCase()
                                .includes(inputValue.toLowerCase())
                            }
                          />
                        </Form.Item>
                      </Col>
                    </Row>

                    <div className="mt-10 pt-14 border-t border-[#f1f5f9]">
                      <div className="text-[13.5px] font-medium text-[#111827] mb-12">
                        Màu sắc & hình ảnh theo màu
                      </div>
                      <Form.List name={[name, 'color']}>
                        {(
                          colorFields,
                          { add: addColor, remove: removeColor },
                        ) => (
                          <div className="flex flex-col gap-12">
                            {colorFields.map(
                              (
                                {
                                  key: colorKey,
                                  name: colorName,
                                  ...colorRestField
                                },
                                colorIndex,
                              ) => {
                                const colorData =
                                  variant.color?.[colorIndex] || {};

                                return (
                                  <div
                                    key={colorKey}
                                    className="adm-color-item"
                                  >
                                    <div className="flex items-center justify-between mb-10">
                                      <span className="text-[13px] font-medium text-[#374151]">
                                        Màu {colorIndex + 1}
                                      </span>
                                      {colorFields.length > 1 && (
                                        <Button
                                          type="text"
                                          danger
                                          size="small"
                                          icon={<HiOutlineTrash size={14} />}
                                          onClick={() => removeColor(colorName)}
                                        >
                                          Xóa màu
                                        </Button>
                                      )}
                                    </div>

                                    <Row gutter={[16, 0]}>
                                      <Col xs={24} md={12}>
                                        <Form.Item
                                          {...colorRestField}
                                          label="Tên màu"
                                          name={[colorName, 'colorName']}
                                        >
                                          <Input placeholder="VD: Xanh Titan, Đen Nhám..." />
                                        </Form.Item>
                                      </Col>
                                      <Col xs={24} md={12}>
                                        <Form.Item
                                          {...colorRestField}
                                          label="Mã màu"
                                          name={[colorName, 'colorHex']}
                                          rules={[
                                            {
                                              required: true,
                                              message: 'Vui lòng chọn mã màu',
                                            },
                                          ]}
                                        >
                                          <ColorPicker
                                            defaultValue="#000000"
                                            showText
                                            allowClear
                                            className="w-full"
                                            onChange={(color) =>
                                              handleColorPickerChange(
                                                color,
                                                index,
                                                colorIndex,
                                              )
                                            }
                                          />
                                        </Form.Item>
                                      </Col>
                                    </Row>

                                    <Form.Item
                                      {...colorRestField}
                                      label={`Hình ảnh cho màu ${colorData.colorName || colorIndex + 1}`}
                                      name={[colorName, 'images']}
                                      className="mb-0!"
                                    >
                                      <Dragger
                                        name="files"
                                        accept="image/*"
                                        listType="picture"
                                        multiple
                                        showUploadList={{
                                          previewIcon: <HiOutlineEye size={15} />,
                                          removeIcon: <HiOutlineTrash size={15} />,
                                        }}
                                        onPreview={handlePreview}
                                        onRemove={(file) =>
                                          handleImageRemove(
                                            file,
                                            index,
                                            colorIndex,
                                          )
                                        }
                                        beforeUpload={(file) => {
                                          if (!file.type.startsWith('image/')) {
                                            message.error(
                                              'Chỉ hỗ trợ tệp hình ảnh',
                                            );
                                            return Upload.LIST_IGNORE;
                                          }
                                          return false;
                                        }}
                                        fileList={createFileList(
                                          colorData.images,
                                          index,
                                          colorIndex,
                                        )}
                                        onChange={(event) =>
                                          handleColorImageChange(
                                            event,
                                            index,
                                            colorIndex,
                                          )
                                        }
                                      >
                                        <div
                                          className="flex flex-col items-center justify-center"
                                          style={{ height: 84 }}
                                        >
                                          <HiOutlineArrowUpTray
                                            size={20}
                                            className="text-[#94a3b8] mb-6"
                                          />
                                          <span className="text-[#475569] text-[13px]">
                                            Chọn hoặc kéo thả ảnh cho màu này
                                          </span>
                                        </div>
                                      </Dragger>
                                    </Form.Item>
                                  </div>
                                );
                              },
                            )}

                            <div>
                              <Button
                                type="dashed"
                                className="adm-btn-default"
                                style={{
                                  height: 36,
                                  borderStyle: 'dashed',
                                }}
                                onClick={() =>
                                  addColor({
                                    colorName: '',
                                    colorHex: '#000000',
                                    images: [],
                                  })
                                }
                                icon={<HiOutlinePlus size={15} />}
                              >
                                Thêm màu
                              </Button>
                            </div>
                          </div>
                        )}
                      </Form.List>
                    </div>
                  </div>
                </div>
              );
            })}

            <Button
              type="dashed"
              className="adm-btn-default w-full"
              style={{ borderStyle: 'dashed' }}
              onClick={() =>
                add({
                  name: '',
                  price: undefined,
                  color: [
                    {
                      colorName: '',
                      colorHex: '#000000',
                      images: [],
                    },
                  ],
                  memory: {
                    ram: undefined,
                    storage: undefined,
                  },
                })
              }
              icon={<HiOutlinePlus size={16} />}
              block
            >
              Thêm biến thể mới
            </Button>
          </div>
        )}
      </Form.List>

      {previewImage && (
        <Image
          wrapperStyle={{ display: 'none' }}
          preview={{
            visible: previewOpen,
            onVisibleChange: (visible) => setPreviewOpen(visible),
            afterOpenChange: (visible) => !visible && setPreviewImage(''),
          }}
          src={previewImage}
        />
      )}
    </div>
  );
}

export default Variants;
