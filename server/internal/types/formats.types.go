package types

import "log/slog"

// ConverterTool names one external converter program.
type ConverterTool string

// The converter programs. LibreOffice is installed with Homebrew. sips and afconvert are part of macOS.
const (
	// ToolLibreOffice converts Office, OpenDocument and Apple iWork files to PDF.
	ToolLibreOffice ConverterTool = "libreoffice"
	// ToolSips converts HEIC, TIFF and PSD images to JPEG.
	ToolSips ConverterTool = "sips"
	// ToolAfconvert converts AIFF and CAF audio to M4A.
	ToolAfconvert ConverterTool = "afconvert"
)

// Conversion is how the server makes a browser-readable copy of one file type.
type Conversion struct {
	// Tool is the converter program.
	Tool ConverterTool
	// Target is the output format and file extension, without a dot.
	Target string
	// ContentType is the HTTP content type of the output.
	ContentType string
}

var (
	officeToPDF = Conversion{Tool: ToolLibreOffice, Target: "pdf", ContentType: "application/pdf"}
	imageToJPEG = Conversion{Tool: ToolSips, Target: "jpeg", ContentType: "image/jpeg"}
	audioToM4A  = Conversion{Tool: ToolAfconvert, Target: "m4a", ContentType: "audio/mp4"}
)

// ConversionsByExtension maps a lower-case extension to its conversion.
// Word and Excel files also have a PDF conversion, for the exact page layout view.
var ConversionsByExtension = map[string]Conversion{
	".pptx": officeToPDF, ".ppt": officeToPDF, ".pps": officeToPDF, ".ppsx": officeToPDF, ".pptm": officeToPDF,
	".odp": officeToPDF, ".key": officeToPDF, ".doc": officeToPDF, ".docx": officeToPDF, ".docm": officeToPDF,
	".dot": officeToPDF, ".dotx": officeToPDF, ".rtf": officeToPDF, ".odt": officeToPDF, ".pages": officeToPDF,
	".wpd": officeToPDF, ".xls": officeToPDF, ".xlsx": officeToPDF, ".xlsm": officeToPDF, ".ods": officeToPDF,
	".numbers": officeToPDF, ".odg": officeToPDF, ".vsd": officeToPDF, ".vsdx": officeToPDF,
	".heic": imageToJPEG, ".heif": imageToJPEG, ".tif": imageToJPEG, ".tiff": imageToJPEG, ".psd": imageToJPEG,
	".aiff": audioToM4A, ".aif": audioToM4A, ".aifc": audioToM4A, ".caf": audioToM4A,
}

// ArchiveFormat names one archive layout that the server can list.
type ArchiveFormat string

// The archive formats.
const (
	// ArchiveZip covers zip and formats built on zip (wheel, jar, vsix).
	ArchiveZip ArchiveFormat = "zip"
	// ArchiveTar is an uncompressed tar file.
	ArchiveTar ArchiveFormat = "tar"
	// ArchiveTarGzip is a gzip-compressed tar file.
	ArchiveTarGzip ArchiveFormat = "tar.gz"
)

// ArchiveFormatsBySuffix maps a lower-case file name suffix to its archive format.
// The handler tests the longest suffix first, so ".tar.gz" wins over ".gz".
var ArchiveFormatsBySuffix = map[string]ArchiveFormat{
	".zip": ArchiveZip, ".whl": ArchiveZip, ".jar": ArchiveZip, ".vsix": ArchiveZip, ".nupkg": ArchiveZip,
	".tar": ArchiveTar, ".tgz": ArchiveTarGzip, ".tar.gz": ArchiveTarGzip, ".gz": ArchiveTarGzip,
}

// ArchiveSuffixesLongestFirst is the order in which the handler tests ArchiveFormatsBySuffix.
var ArchiveSuffixesLongestFirst = []string{".tar.gz", ".nupkg", ".vsix", ".zip", ".whl", ".jar", ".tar", ".tgz", ".gz"}

// HiddenNames are file names that listings never show.
var HiddenNames = map[string]bool{".DS_Store": true, ".localized": true, "Icon\r": true}

// SkippedSearchDirs are folder names that a search does not enter. They hold generated or vendored files.
var SkippedSearchDirs = map[string]bool{
	".git": true, "node_modules": true, ".venv": true, "venv": true, "__pycache__": true, ".next": true,
	".turbo": true, ".cache": true, ".mypy_cache": true, ".pytest_cache": true, ".terraform": true,
}

// OpenActionArgs maps an open action to the arguments for the macOS "open" program, before the path.
var OpenActionArgs = map[string][]string{
	"app":    {},
	"finder": {"-R"},
}

// ClientLogLevels maps a browser log level to its slog level.
var ClientLogLevels = map[string]slog.Level{"info": slog.LevelInfo, "warn": slog.LevelWarn, "error": slog.LevelError}
