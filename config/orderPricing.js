const PRICE_PER_PAGE = {
  color: 5,
  bw: 2,
};

const normalizeFilesData = (filesData) => {
  if (!Array.isArray(filesData) || filesData.length === 0) {
    throw new Error("At least one file is required");
  }

  return filesData.map((file, index) => {
    const pages = Number(file?.pages);
    const copies = Number(file?.copies);
    const color = file?.color;

    if (!file?.name || typeof file.name !== "string") {
      throw new Error(`Invalid file name at index ${index}`);
    }

    if (!Number.isInteger(pages) || pages < 1) {
      throw new Error(`Invalid pages value at index ${index}`);
    }

    if (!Number.isInteger(copies) || copies < 1) {
      throw new Error(`Invalid copies value at index ${index}`);
    }

    if (!Object.prototype.hasOwnProperty.call(PRICE_PER_PAGE, color)) {
      throw new Error(`Invalid color value at index ${index}`);
    }

    return {
      name: file.name.trim(),
      pages,
      copies,
      color,
      doubleSided: Boolean(file.doubleSided),
    };
  });
};

const calculateOrderTotals = (filesData) =>
  filesData.reduce(
    (totals, file) => {
      const pricePerPage = PRICE_PER_PAGE[file.color];
      const fileAmount = file.pages * file.copies * pricePerPage;

      totals.totalPages += file.pages;
      totals.totalAmount += fileAmount;

      return totals;
    },
    { totalPages: 0, totalAmount: 0 }
  );

module.exports = {
  PRICE_PER_PAGE,
  normalizeFilesData,
  calculateOrderTotals,
};
