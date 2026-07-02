from ai_dev_agent.tools.contracts import ToolRisk
from ai_dev_agent.tools.file_tools import build_edit_proposal, read_text_file, validate_repo_file
from ai_dev_agent.tools.shell_tools import classify_command, run_command
from ai_dev_agent.tools.test_tools import detect_test_command


def test_classify_command_marks_read_only_git_as_read() -> None:
    assert classify_command(["git", "status", "--short"]) == ToolRisk.READ
    assert classify_command(["git", "diff", "--stat"]) == ToolRisk.READ


def test_classify_command_marks_git_reset_as_destructive() -> None:
    assert classify_command(["git", "reset", "--hard"]) == ToolRisk.DESTRUCTIVE


def test_run_command_refuses_unknown_command_without_approval(tmp_path) -> None:
    result = run_command(command=["custom-tool", "--write"], cwd=tmp_path)

    assert result.exitCode is None
    assert result.requiresApproval is True
    assert result.risk == ToolRisk.UNKNOWN
    assert "requires approval" in result.stderr


def test_detect_test_command_handles_utf8_bom_package_json(tmp_path) -> None:
    (tmp_path / "package.json").write_text(
        '\ufeff{"scripts":{"test":"node --test"}}',
        encoding="utf-8",
    )

    assert detect_test_command(tmp_path) == ["npm", "test"]


def test_file_tools_reject_paths_outside_repo(tmp_path) -> None:
    try:
        validate_repo_file(tmp_path, "../outside.txt")
    except ValueError as error:
        assert "outside" in str(error)
    else:
        raise AssertionError("Expected path validation to reject traversal")


def test_file_read_is_bounded_and_edit_proposal_does_not_write(tmp_path) -> None:
    source = tmp_path / "hello.txt"
    source.write_text("hello\n", encoding="utf-8")

    result = read_text_file(tmp_path, "hello.txt")
    proposal = build_edit_proposal(tmp_path, "hello.txt", "hello\nworld\n", run_id="run_test")

    assert str(result["content"]).replace("\r\n", "\n") == "hello\n"
    assert proposal["requiresApproval"] is True
    assert proposal["writesFile"] is False
    assert proposal["runId"] == "run_test"
    assert proposal["baseContentSha256"]
    assert proposal["replacementSha256"]
    assert "+world" in proposal["diff"]
    assert source.read_text(encoding="utf-8").replace("\r\n", "\n") == "hello\n"
