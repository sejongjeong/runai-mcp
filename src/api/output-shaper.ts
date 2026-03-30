const MAX_RESPONSE_LENGTH = 50_000;

export function shapeOutput(data: unknown): unknown {
  const json = JSON.stringify(data, null, 2);
  if (json.length <= MAX_RESPONSE_LENGTH) {
    return data;
  }

  if (Array.isArray(data)) {
    return {
      _truncated: true,
      _totalItems: data.length,
      _showing: Math.min(data.length, 20),
      items: data.slice(0, 20),
    };
  }

  const truncatedJson = json.slice(0, MAX_RESPONSE_LENGTH);
  return {
    _truncated: true,
    _originalLength: json.length,
    data: truncatedJson,
  };
}
